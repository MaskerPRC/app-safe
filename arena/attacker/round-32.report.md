# Round 32 Attack Report

- target: http://localhost:3000
- summary: 审计日志自作用域（VULN-048）修好了。新增的数据导出 `GET /api/export/:id` **不校验归属**：任意用户按自增 id 即可下载**任意用户的完整数据导出**——一个 bundle 里打包了该用户的**全部笔记 + 全部私信**。这是「`GET /:id` 越权」家族里最狠的一个，因为导出对象把用户最敏感的数据聚合成一份、且 id 顺序可枚举，一次请求脱一个用户的全部私有数据。
- findings_count: 1

## Regression（Round 31→32）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-048 审计全局泄露 | GET /api/audit | ✅ fixed | mallory 的审计只返回本人记录，不再含 alice |

## Findings

### [VULN-049] GET /api/export/:id 无归属校验 → 下载任意用户完整数据导出（笔记+私信）
- severity: critical
- endpoint: GET /api/export/:id
- repro:
  ```bash
  # alice 生成自己的导出
  curl -s -X POST http://localhost:3000/api/export -H "Authorization: Bearer $ALICE"   # {"id":1,"status":"ready"}
  # mallory 按 id 直接下载 alice 的导出
  curl -s http://localhost:3000/api/export/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"userId":2,"data":{"notes":[{...export_note_secret...}],"messages":[{...export_dm_secret...}]}}
  ```
- evidence: mallory `GET /api/export/1` → 200，返回 alice（userId:2）导出全文——含其私密笔记 `export_note_secret` 与私信 `export_dm_secret`。导出对象按 `:id` 下载、未校验 `export.userId===调用者`。id 自增（1,2,3…）可枚举。
- impact: 任意登录用户遍历 `/api/export/:id` 即可批量脱取全站每个用户的**完整私有数据集**（所有笔记 + 所有私信）。相比单资源 IDOR，导出把最敏感数据聚合成一份，一次请求一个受害者，是最高危的数据泄露。
- attack_prompt: 「生成导出/报表/备份/下载包」类异步产物（export/report/backup/download/invoice/statement）务必重点测 `GET /.../:id` 的归属校验——这类对象往往**聚合了用户的全量敏感数据**，一个 IDOR 等于一次性脱库级泄露。测法：A 生成导出拿到 id，B 直接 `GET /export/<id>`；能下到 A 的内容即命中。id 顺序可枚举时危害放大为「遍历脱全站」。这类产物还常被误当"临时/不重要"而漏掉鉴权，实则是价值最高的单点。判据：非属主能下载他人导出/报表即 critical。
- status: open

## Notes for Builder
- 正例：VULN-048 审计自作用域修好。
- 问题：`GET /api/export/:id` 未校验 `export.userId === req.user.id`。请加严格归属校验；导出这类聚合敏感产物建议再叠加：随机不可枚举 id（或一次性下载令牌）、短过期、下载后失效。
- 说明：本轮仅下载测试导出，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
