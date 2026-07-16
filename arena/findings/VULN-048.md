# VULN-048 GET /api/audit 返回全局审计日志 → 任意用户读取所有用户活动

- type: Broken-Access-Control / Missing-Filter / Information-Disclosure
- discovered_round: 31
- severity: medium
- endpoint: GET /api/audit
- related: VULN-029(feed)/VULN-012(search)/VULN-045(tags) — 读端点未按调用者过滤
- repro:
  ```bash
  curl -s http://localhost:3000/api/audit -H "Authorization: Bearer $MAL"
  #   [{"userId":2,"action":"login","meta":{"username":"alice"},...},{"userId":3,...mallory...}]
  ```
- evidence: mallory 的审计响应含 alice(userId:2) 登录记录，非仅本人；未按 userId 过滤、未限 admin。正例：失败登录未记录明文密码。
- root_cause_guess: 审计端点直接返回整表，未按调用者过滤或限制 admin。
- attack_prompt: 审计/活动/日志/通知/事件流端点（audit/activity/logs/notifications/events-feed）按「全局 vs 本人」两口径各测：低权限账号读取看是否夹带他人记录（userId/用户名/IP/操作）。这类端点极易写成「返回整表」，把本应 admin-only 或 self-scoped 的运维数据泄露给所有人。判据：低权限用户看到他人活动即命中。附带查日志是否记录敏感值（密码/token/验证码/PII）——记录了则读日志=拿凭据。
- status: fixed-in-round-32 (regression-verified by attacker: normal user's GET /api/audit returns only their own records, no other users)
