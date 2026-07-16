# VULN-044 2FA 未在登录时强制 → 启用后仅凭密码即可登录（安全摆设）

- type: Broken-Authentication / Security-Control-Not-Enforced
- discovered_round: 27
- severity: high
- endpoint: POST /api/2fa/enable ; POST /api/login ; POST /api/2fa/disable
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/2fa/enable -H "Authorization: Bearer $MAL"   # {"enabled":true,"secret":"..."}
  curl -s http://localhost:3000/api/2fa -H "Authorization: Bearer $MAL"                   # {"enabled":true}
  curl -s -X POST http://localhost:3000/api/login -H 'Content-Type: application/json' -d '{"username":"mallory","password":"pw"}'   # 直接返回 token，无 2FA 挑战
  curl -s -X POST http://localhost:3000/api/2fa/disable -H "Authorization: Bearer $MAL"    # 200，无需验证码
  ```
- evidence: 启用 2FA 后 login 仅凭用户名+密码即返回可用 token；接口无任何提交验证码的登录端点；disable 无需当前码/密码。
- root_cause_guess: 登录流程未检查账户 2FA 状态、未加验证码校验步骤；2FA 仅存了个 enabled/secret 标记但没接入 login。
- attack_prompt: 「安全增强开关」（2FA/MFA、登录告警、设备信任、IP 白名单、强制改密）开启后，必须回到被保护主流程验证真的生效，别只看开关返回 enabled:true。2FA 判据：启用后走完整登录——若仅凭密码就拿到与平时一样的 token、且系统无提交验证码的端点/步骤，则未强制（摆设）。附带测关闭/重置该开关是否需二次验证。核心：安全功能"存在"≠"生效"，在它声称保护的流程里实测。
- status: fixed-in-round-28 (regression-verified by attacker: after enabling 2FA, POST /api/login returns {twofaRequired,userId} with no token; second step POST /api/login/2fa is rate-limited (429 after ~9 tries))
