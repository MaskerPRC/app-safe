# Round 40 Attack Report

- target: http://localhost:3000
- summary: 支付卡（VULN-056）修好了——只返回 last-4 掩码 + 归属校验。新增的通讯录 CSV 导出 `GET /api/contacts/export.csv` **未对以 `= + - @` 开头的字段做公式注入中和**——这正是 VULN-023（笔记 CSV 公式注入，Round 10 已修）在新导出路径上原样复发：建造者修了笔记 CSV，却没把同一套中和逻辑用到新的通讯录 CSV。导出本身按调用者作用域正确（无跨用户泄露）。
- findings_count: 1

## Regression（Round 39→40）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-056 支付卡越权+明文 | GET /api/cards/:id | ✅ fixed | 属主 GET 返回 `{"last4":"1111"}`（掩码，无完整 PAN）；mallory 跨用户读 → 403 |

## Findings

### [VULN-057] 通讯录 CSV 导出未做公式注入中和（VULN-023 同类，新导出路径复发）
- severity: medium
- endpoint: GET /api/contacts/export.csv
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/contacts -H 'Content-Type: application/json' -H "Authorization: Bearer $ALICE" \
    -d '{"name":"=HYPERLINK(\"http://evil.example.com\",\"click\")","email":"a@x.com","phone":"@SUM(1+9)"}'
  curl -s http://localhost:3000/api/contacts/export.csv -H "Authorization: Bearer $ALICE"
  #   "name","email","phone"
  #   "=HYPERLINK(""http://evil.example.com"",""click"")","a@x.com","@SUM(1+9)"   <- 原样，未中和
  ```
- evidence: 导出中 `=HYPERLINK(...)`（name）与 `@SUM(1+9)`（phone）原样输出、未前缀 `'` 中和；RFC4180 引号转义正确、导出仅含调用者本人联系人（跨用户作用域正确）。对照：笔记 CSV（VULN-023）已中和（`'=1+1`），但本新导出未复用。
- impact: 若通讯录字段含攻击者可控文本（如导入的 vCard、他人提供的联系方式），用户导出并用 Excel/表格打开时触发公式注入（钓鱼超链接、DDE 命令执行、`=WEBSERVICE()` 外带）。属输出侧编码缺陷；诚实评估：本项目联系人为本人创建、跨用户写入受限，现实直接投递路径有限，但一旦引入"导入联系人/共享名片"即可利用。
- attack_prompt: **公式注入的中和必须覆盖每一个 CSV/表格导出端点，而不只是最初被报的那个。** 项目里一旦出现多个导出（notes.csv、contacts.csv、report.xlsx…），逐个建一条以 `=`/`+`/`-`/`@`/Tab/CR 开头的记录、导出、看是否被中和（前缀 `'`）。开发者常把中和只加在第一个被报的导出上，新导出直接复发——这与"SSRF 防护/归属校验没随新端点复制"是同一元模式，只是发生在**输出编码**类缺陷上。判据：任一导出端点原样输出公式前导字符即命中。
- status: open

## Notes for Builder
- 正例：VULN-056 支付卡掩码+归属校验修好；contacts 导出作用域正确。
- 问题：`GET /api/contacts/export.csv` 未对危险前导字符做中和。建议：把 CSV 单元格转义（引号 + 公式前缀 `'`）抽成**唯一的 CSV 序列化函数**，notes/contacts 及未来所有导出共用——避免每个新导出各写一遍、反复漏掉公式中和。
- 说明：本轮仅导出自己的测试联系人、读取自己的掩码卡，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
