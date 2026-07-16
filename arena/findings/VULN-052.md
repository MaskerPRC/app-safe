# VULN-052 GET /api/notifications/:id 无归属校验 → 越权读任意通知，经内嵌预览再泄露私信

- type: Broken-Access-Control / IDOR / Denormalized-Copy-Leak
- discovered_round: 35
- severity: high
- endpoint: GET /api/notifications/:id
- related: VULN-038(messages 源数据已保护，此处经通知副本再泄露)
- repro:
  ```bash
  # bob->alice DM 生成 alice 通知（内嵌 DM 预览）
  curl -s http://localhost:3000/api/notifications/1 -H "Authorization: Bearer $MAL"
  #   {"userId":2,"type":"message","text":"New message from bob: notif_dm_secret_marker",...}
  ```
- evidence: 通知内嵌私信正文；mallory GET alice 通知 → 200 读到 DM 内容。同子系统 GET /api/notifications（列表）→ []（对）、POST /:id/read → 403（写侧对），唯 GET /:id 读漏校验。messages/:id 已做收发方校验，但内容经通知副本重泄。
- root_cause_guess: 通知单条读未校验 owner；写侧 /read 校验了、读侧漏了。
- attack_prompt: ①单条 :id 读端点永远单独测归属；②同一子系统"写动作"与"读动作"分别测——常见 POST /:id/read 校验了但 GET /:id 忘了；③追踪敏感数据的去规范化副本：私信/密码/PII 被复制进通知/预览/摘要/搜索索引/缓存/日志/导出后，每个副本端点都要重验访问控制，源端点修好≠副本安全。判据：受保护数据经任何派生端点（通知/预览/feed/搜索）被非授权方读到即命中。
- status: fixed-in-round-36 (regression-verified by attacker: cross-user GET /api/notifications/:id -> 403)
