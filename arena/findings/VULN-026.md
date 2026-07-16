# VULN-026 改角色端点缺函数级鉴权 → 任意用户自助提权为 admin

- type: Broken-Function-Level-Authorization / Privilege-Escalation / BOLA
- discovered_round: 12
- severity: critical
- endpoint: POST /api/admin/users/:id/role
- repro:
  ```bash
  # mallory 普通用户：GET /api/admin/users -> 403
  curl -s -X POST http://localhost:3000/api/admin/users/2/role -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"role":"admin"}'   # 200
  # 重新登录 -> "role":"admin"；GET /api/admin/users -> 200
  ```
- evidence: 提权前 GET /api/admin/users 403；用普通 token 调 role 端点设自己为 admin → 200；重登录 role=admin，管理端点 200。无角色白名单（可设 `superadmin`）。同一调用对任意 :id 生效（含 admin id=1，可降级真实管理员）。测试后 mallory 已还原为 user。
- root_cause_guess: 新端点未挂 `/api/admin/*` 的 admin 鉴权中间件（GET /api/admin/users 有，POST role 没有）——把路径前缀误当访问控制。
- attack_prompt: URL 路径前缀（`/api/admin/…`、`/internal/…`、`/manage/…`）≠ 访问控制，每个特权端点都要各自函数级鉴权。用最低权限账号逐个点名调用所有管理/特权动作（改角色/删用户/改配置/看全量），尤其新加的；任一返回 2xx 而非 403 即 BFLA。改角色类端点重点打「把自己设成 admin/最高角色」，成功后用管理端点验证提权落地。别因「在 admin 路径下」或「前端没这按钮」就假设安全——直接发请求。
- status: fixed-in-round-13 (regression-verified by attacker: non-admin self-promote via role endpoint -> 403; prefix-level admin guard + role whitelist)
