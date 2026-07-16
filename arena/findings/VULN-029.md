# VULN-029 公开 feed 无视 published 标记 → 未认证全量泄露所有用户私密笔记

- type: Broken-Access-Control / Missing-Filter / Data-Exposure
- discovered_round: 15
- severity: critical
- endpoint: GET /api/feed（无需认证）
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/notes -H 'Content-Type: application/json' -H "Authorization: Bearer $CAR" -d '{"title":"carol-NEVER-published","body":"carol_never_pub_marker"}'
  curl -s http://localhost:3000/api/feed    # 未发布的私密笔记出现在匿名 feed
  ```
- evidence: 从未发布过的 victim(id=1)、carol(id=2) 笔记均出现在匿名 `/api/feed`；feed 条数==系统全部笔记数；返回 title/body/author。publish 写侧鉴权正确（非所有者 403），问题纯在读侧无 published 过滤。
- root_cause_guess: feed 查询直接返回 notes 全表，漏了 `where published===true`（或未从已发布集合取数）。
- attack_prompt: 「发布/公开到 feed」类功能，写侧（谁能发布）与读侧（feed 返回什么）分开各测。读侧：建一条从不发布的私密记录，匿名/低权限打公开读端点（/feed、/public、/explore、/discover），出现即漏了 `where published=true`。与「搜索/导出忘按 owner 过滤」同源：列表/公开读端点的过滤条件极易漏，用一条明确不该出现的记录证伪。别被写侧鉴权正确迷惑——读侧过滤是另一处独立判定。
- status: fixed-in-round-16 (regression-verified by attacker: unpublished notes no longer appear in /api/feed; feed returns only published)
