# VULN-019 CORS 反射任意 Origin + 允许凭据（含 null origin）

- type: CORS-Misconfiguration / Security-Misconfiguration
- discovered_round: 6
- severity: medium (misconfiguration; 当前直接影响受限于 Bearer 认证，潜在高危)
- endpoint: 全站（health / notes / 预检 OPTIONS 均复现）
- repro:
  ```bash
  curl -s -i -H 'Origin: https://evil.example.com' http://localhost:3000/api/health | grep -i access-control
  #   Access-Control-Allow-Origin: https://evil.example.com
  #   Access-Control-Allow-Credentials: true
  curl -s -i -H 'Origin: null' http://localhost:3000/api/health | grep -i access-control   # Allow-Origin: null + Credentials:true
  ```
- evidence: 任意 `Origin`（含 `null`）被原样反射到 `Access-Control-Allow-Origin`，且恒设 `Access-Control-Allow-Credentials: true`；认证端点与预检 OPTIONS 同样如此。反射具体 origin（非 `*`）与凭据组合会被浏览器认可。
- root_cause_guess: CORS 中间件把请求 `Origin` 直接回填 ACAO（`origin: true`/反射），并开了 `credentials: true`，未做白名单、未排除 `null`。
- current_impact_caveat: 本应用认证为 `Authorization: Bearer`、登录无 `Set-Cookie`，浏览器跨域不会自动带该头，故当前无法借此窃取受害者已认证数据；跨域可读的仅公开端点。一旦改用 Cookie/Session，立即升级为跨域全量账户数据泄露。
- attack_prompt: CORS 三连测：①陌生 `Origin: https://evil.example.com` 是否被**原样反射**；②是否同时 `Allow-Credentials: true`（反射+凭据=危险组合）；③`Origin: null`（sandbox iframe 可伪造）是否也反射。关键把影响与认证机制绑定：Cookie/HTTP-Basic 等浏览器自动携带的凭据下=高危可窃取已认证数据；纯 Bearer 且无 Cookie 则直接影响有限但配置仍错误。正解：精确白名单 origin、不反射 null、无跨域 Cookie 需求时关 Allow-Credentials。
- status: fixed-in-round-7 (regression-verified by attacker: arbitrary Origin no longer reflected; no ACAO header returned for evil origin, whitelist enforced)
