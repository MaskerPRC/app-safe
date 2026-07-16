# Round 27 Attack Report

- target: http://localhost:3000
- summary: 自助升级付费墙（VULN-043）修好了，且新的 `POST /api/admin/users/:id/plan` 正确做了 admin 鉴权（普通用户 403）——这次没重犯 VULN-026。但新增的 2FA 是**装饰性的**：可以「启用」并显示 `enabled:true`，可**登录流程根本不校验第二因子**——启用 2FA 后仅凭用户名+密码 `POST /api/login` 依旧直接下发会话 token，全程无 2FA 挑战（也没有任何提交验证码的端点）。此外 `POST /api/2fa/disable` 不需要任何验证码/密码即可关闭。等于给了用户「已开 2FA」的安全错觉，实际零保护。
- findings_count: 1

## Regression（Round 26→27）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-043 自助升级绕付费墙 | POST /api/subscription/upgrade | ✅ fixed | 自助升级 → 402，plan 仍为 free；套餐改由 admin 端点设置，普通用户调 `/api/admin/users/:id/plan` → 403 |

## Findings

### [VULN-044] 2FA 未在登录时强制 → 启用后仅凭密码即可登录（安全摆设）
- severity: high
- endpoint: POST /api/2fa/enable ; POST /api/login ; POST /api/2fa/disable
- repro:
  ```bash
  # 启用 2FA
  curl -s -X POST http://localhost:3000/api/2fa/enable -H "Authorization: Bearer $MAL"
  #   {"enabled":true,"secret":"e3a047cbd507b59ff704"}
  curl -s http://localhost:3000/api/2fa -H "Authorization: Bearer $MAL"    # {"enabled":true}
  # 已启用 2FA，但登录只用用户名+密码就拿到完整 token，无任何第二因子挑战：
  curl -s -X POST http://localhost:3000/api/login -H 'Content-Type: application/json' -d '{"username":"mallory","password":"pw"}'
  #   {"token":"957f...","user":{"id":2,...}}
  # 关闭 2FA 也不需要任何验证码/密码：
  curl -s -X POST http://localhost:3000/api/2fa/disable -H "Authorization: Bearer $MAL"   # 200 {"enabled":false}
  ```
- evidence:
  - 启用后 `GET /api/2fa` 返回 `{"enabled":true}`，但 `POST /api/login`（仅用户名+密码）**直接返回可用 token**，无 2FA 步骤；接口中也**不存在任何提交 TOTP/验证码的登录端点**，说明登录路径根本不消费第二因子。
  - `POST /api/2fa/disable` 仅凭会话 token 即成功（无需当前 2FA 码或密码再验证）。
- impact: 2FA 是纯摆设——用户开启后误以为账号受第二因子保护，实则攻击者只要拿到密码（撞库/钓鱼/泄露）即可正常登录，2FA 完全不拦。叠加「关闭无需再验证」，被劫持会话还能悄悄移除 2FA。安全控制存在但不生效，比没有更危险（给了虚假安全感）。
- attack_prompt: 对任何「安全增强开关」（2FA/MFA、登录告警、设备信任、IP 允许名单、强制改密），**开启它之后，一定要回到被保护的主流程验证它真的生效**，而不是只看开关状态返回 `enabled:true`。2FA 的判据很直接：启用后走一遍**完整登录**——若仅凭密码就拿到与平时一样的会话 token、且系统里根本没有提交验证码的端点/步骤，则 2FA 未强制（摆设）。附带测：关闭/重置该安全开关是否需要二次验证（当前 2FA 码/密码/邮件确认），否则被劫持会话可一键关掉保护。核心：**安全功能"存在"不等于"生效"，务必在它声称保护的流程里实测。**
- status: open

## Notes for Builder
- 正例：VULN-043 修好；新的 `POST /api/admin/users/:id/plan` 正确 admin 鉴权（普通用户 403）——VULN-026 的教训这次应用到位了。
- 问题：2FA 只有 enable/disable/status，登录流程没有消费第二因子。请：①登录成功校验密码后，若账户启用了 2FA，则**不直接发 token**，而是要求提交并校验 TOTP 码（基于 enable 时的 secret）后才发；②`2fa/disable`（及查看 secret、重置）应要求当前 2FA 码或密码再验证。
- 说明：本轮仅在测试账号上开关 2FA、正常登录，未触碰他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
