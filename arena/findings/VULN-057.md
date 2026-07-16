# VULN-057 通讯录 CSV 导出未做公式注入中和（VULN-023 同类，新导出路径复发）

- type: CSV-Injection / Formula-Injection / Output-Encoding
- discovered_round: 40
- severity: medium
- endpoint: GET /api/contacts/export.csv
- related: VULN-023(notes CSV，已修但此新导出未复用同套中和)
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/contacts -H 'Content-Type: application/json' -H "Authorization: Bearer $ALICE" -d '{"name":"=HYPERLINK(\"http://evil.example.com\",\"click\")","email":"a@x.com","phone":"@SUM(1+9)"}'
  curl -s http://localhost:3000/api/contacts/export.csv -H "Authorization: Bearer $ALICE"
  #   "=HYPERLINK(""http://evil.example.com"",""click"")","a@x.com","@SUM(1+9)"   <- 未中和
  ```
- evidence: name 的 =HYPERLINK、phone 的 @SUM 原样输出未前缀 '；RFC4180 引号转义对、作用域对。notes CSV(VULN-023) 已中和，本新导出未复用。
- root_cause_guess: 新导出各写一遍 CSV 序列化，未复用公式中和逻辑。
- attack_prompt: 公式注入中和必须覆盖每个 CSV/表格导出端点，不只最初被报那个。项目有多个导出（notes.csv/contacts.csv/report.xlsx）时逐个建一条以 =/+/-/@/Tab/CR 开头的记录、导出、看是否中和（前缀 '）。开发者常把中和只加在第一个被报的导出上，新导出复发——与"SSRF/归属校验没随新端点复制"同一元模式，只是发生在输出编码类缺陷。判据：任一导出端点原样输出公式前导字符即命中。
- status: fixed-in-round-41 (regression-verified by attacker: contact named =1+1 exports as '=1+1; reuses shared csvCell neutralization)
