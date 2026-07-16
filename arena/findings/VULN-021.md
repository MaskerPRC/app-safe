# VULN-021 认证端点缺速率限制/锁定 → 在线口令爆破 / 凭据填充

- type: Broken-Auth / Missing-Rate-Limiting (defense-in-depth)
- discovered_round: 8（由 Attacker 作为"残留观察"如实记录，未计入对抗 finding）
- severity: medium（纵深防御缺失；放大在线爆破/撞库，非直接可越权）
- endpoint: POST /api/login、/api/register、/api/forgot-password、/api/reset-password、/api/tokens
- repro: 对 `/api/login` 连续 10+ 次错误口令，均返回 401，无节流/无锁定/无退避，随后正确口令仍可登录。
- root_cause_guess: 快速开发未加限流/锁定——认证端点默认无限次尝试。
- attack_prompt: |
    对认证类未认证端点（登录/注册/找回/发码/换 token）做「高频重放」测试：
    快速连发 N 次（含故意失败），观察是否出现 429/账户锁定/验证码升级/指数退避。
    若始终 200/401 无节流，即缺失限流——可支撑在线口令爆破、凭据填充、验证码轰炸、
    找回 token 在线枚举（尤其当 token 熵不高时，限流缺失会把"理论可爆破"变成"实际可爆破"）。
    正确做法：按 IP + 账号双维度限流，失败到阈值后锁定/退避，找回/发码额外做全局与单账号频控。
- status: fixed-in-round-9（对 5 个认证端点加固定窗口限流：login 10/min、register 20/min、
  forgot 5/min、reset 10/min、tokens 20/min；返回 429）
- attacker-verified-round-9: ✅ 复测通过——/api/login 连打 10 次 401 后转 429；/api/forgot-password 5 次 200 后转 429。限流生效。
