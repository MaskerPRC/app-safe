# VULN-049 GET /api/export/:id 无归属校验 → 下载任意用户完整数据导出（笔记+私信）

- type: Broken-Access-Control / IDOR / Mass-Data-Exposure
- discovered_round: 32
- severity: critical
- endpoint: GET /api/export/:id
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/export -H "Authorization: Bearer $ALICE"   # {"id":1,"status":"ready"}
  curl -s http://localhost:3000/api/export/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"userId":2,"data":{"notes":[...export_note_secret...],"messages":[...export_dm_secret...]}}
  ```
- evidence: mallory GET /api/export/1 → 200，返回 alice(userId:2) 导出全文（私密笔记+私信）。按 :id 下载、未校验 export.userId===调用者；id 自增可枚举。
- root_cause_guess: 导出下载端点未校验归属。
- attack_prompt: 「生成导出/报表/备份/下载包」类异步产物（export/report/backup/download/invoice/statement）重点测 GET /.../:id 归属——这类对象常聚合用户全量敏感数据，一个 IDOR = 一次性脱库级泄露。测法：A 生成导出拿 id，B 直接 GET /export/<id>；能下到 A 内容即命中；id 顺序可枚举则遍历脱全站。这类产物常被当"临时/不重要"漏掉鉴权，实则价值最高的单点。判据：非属主能下载他人导出/报表即 critical。
- status: fixed-in-round-33 (regression-verified by attacker: cross-user GET /api/export/:id -> 403)
