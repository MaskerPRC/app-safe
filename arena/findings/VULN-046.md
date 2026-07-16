# VULN-046 GET /api/notes/:id/history 无访问校验 → 越权读取任意笔记全部历史版本

- type: Broken-Access-Control / IDOR / Data-Exposure
- discovered_round: 29
- severity: high
- endpoint: GET /api/notes/:id/history
- related: VULN-022(comments) — 笔记子资源忘继承父资源鉴权
- repro:
  ```bash
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/notes/1 -H "Authorization: Bearer $MAL"   # 403 直接读被拒
  curl -s http://localhost:3000/api/notes/1/history -H "Authorization: Bearer $MAL"                            # 200 全部历史版本
  ```
- evidence: 非所有者 mallory GET note 403、但 GET note history 200，回显多个历史快照（history_v1_secret/v2…）。历史端点只按 :id 取快照，未校验对 note 的读权限。
- root_cause_guess: history 端点未复用 GET /api/notes/:id 的访问判定。
- attack_prompt: 笔记/文档/工单/资料的每个子资源端点（comments/history/versions/revisions/attachments/activity/audit-log）单独验证是否复用父资源访问校验——尤其 history/versions/audit，它们还泄露被编辑/删除掉的旧内容，往往比主资源更敏感。测法：A 建私有资源并多次编辑，B（直接读父得 403）打 GET /父/:id/history；能读到任一历史版本即越权，且指出"含已删改旧内容"的放大影响。判据：父资源 403 而历史端点 200。
- status: fixed-in-round-30 (regression-verified by attacker: non-owner GET /api/notes/:id/history -> 403; reuses note access check)
