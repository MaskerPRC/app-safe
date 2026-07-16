# VULN-045 GET /api/tags/:tag 不按归属过滤 → 按标签越权检索任意用户私密笔记

- type: Broken-Access-Control / Missing-Filter / Data-Exposure
- discovered_round: 28
- severity: high
- endpoint: GET /api/tags/:tag
- related: VULN-012(search)/VULN-029(feed) — 同类「检索端点漏归属过滤」
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/notes/1/tags -H 'Content-Type: application/json' -H "Authorization: Bearer $ALICE" -d '{"tag":"confidential"}'
  curl -s http://localhost:3000/api/tags/confidential -H "Authorization: Bearer $MAL"
  #   [{"id":1,"title":"apriv","body":"tag_leak_marker","userId":2}]   <- alice 私密笔记
  ```
- evidence: mallory 按标签检索到 alice 私密笔记全文（userId:2）。检索按标签匹配全库、未叠加 userId===调用者/可见性过滤。写侧 POST /api/notes/:id/tags 给他人笔记打标签 → 403（正确）。
- root_cause_guess: 标签检索 `notes.filter(n => n.tags.includes(tag))` 未加归属过滤。
- attack_prompt: 每个「按某维度检索/筛选笔记」的读端点（搜索 q、按标签、按日期/状态、按 folder/project）都要独立验证是否叠加了归属/可见性过滤。开发者常在 /notes 列表过滤对了、却在新检索维度漏 where userId=me。测法：A 用某标签/关键词标记私密笔记，B 用同标签/关键词检索，B 拿到 A 内容即漏过滤。判据：任何「按条件返回笔记集合」的端点能返回非本人可见的笔记即命中。本项目最高频漏洞族，每新增一个检索维度都要重打。
- status: fixed-in-round-29 (regression-verified by attacker: mallory tag search of alice's private note -> []; visibility filter applied)
