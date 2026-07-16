# VULN-054 PUT /api/users/me/preferences 无字段白名单 → mass-assignment 提权+绕付费墙

- type: Mass-Assignment / Privilege-Escalation / Broken-Access-Control
- discovered_round: 37
- severity: critical
- endpoint: PUT /api/users/me/preferences
- related: VULN-003(users/me mass-assign，已修但此新端点复发)、VULN-043(billing)、VULN-026(role)
- repro:
  ```bash
  curl -s -X PUT http://localhost:3000/api/users/me/preferences -H 'Content-Type: application/json' -H "Authorization: Bearer $EVE" -d '{"theme":"dark","role":"admin"}'
  # 重新登录 -> role:admin；GET /api/admin/users -> 200
  curl -s -X PUT http://localhost:3000/api/users/me/preferences -H 'Content-Type: application/json' -H "Authorization: Bearer $FRANK" -d '{"plan":"pro"}'
  curl -s http://localhost:3000/api/analytics -H "Authorization: Bearer $FRANK"   # 200 pro 解锁
  ```
- evidence: {role:admin} → 重登 role:admin、GET /api/admin/users 200；{plan:pro} → subscription plan:pro、analytics 200；{id:1} 也被采纳。偏好端点整体合并请求体、无白名单。原型链污染不存在（__proto__ 未污染全局）。
- root_cause_guess: PUT preferences `Object.assign(user, req.body)`，无字段白名单；主端点/admin 端点的加固未覆盖此新端点。
- attack_prompt: 每个"更新当前用户"的写端点都独立测 mass-assignment——不只主 PUT /users/me，还有 preferences/settings/profile/avatar 等任何"改我"端点。塞越权字段 role/isAdmin/plan/entitlement/credits/id/userId/verified，提交后重登+访问特权功能确认落地。关键：团队常把字段白名单只加在主更新端点，新增的次要更新端点直接 Object.assign(user, body)，一次性绕过之前所有 authz/计费加固。判据：任一"改我"端点能写决定权限/计费的字段即 critical。顺带 __proto__/constructor.prototype 测原型链污染。
- status: fixed-in-round-38 (regression-verified by attacker: preferences {role:admin,plan:pro} ignored -> role stays user, admin 403, plan stays free)
