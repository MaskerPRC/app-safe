# VULN-028 改密码不吊销已签发的 JWT API token（补救不彻底）

- type: Broken-Session-Management / Incomplete-Credential-Revocation
- discovered_round: 14
- severity: medium
- endpoint: POST /api/change-password（影响 POST /api/tokens 的 JWT）；reset-password 大概率同样
- repro:
  ```bash
  JWT=$(curl -s -X POST http://localhost:3000/api/tokens -H "Authorization: Bearer $SESSION" | jq -r .apiToken)
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/notes -H "Authorization: Bearer $JWT"   # 200
  curl -s -X POST http://localhost:3000/api/change-password -H 'Content-Type: application/json' -H "Authorization: Bearer $SESSION" -d '{"currentPassword":"cur","newPassword":"new"}'
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/notes -H "Authorization: Bearer $JWT"   # 仍 200（应 401）
  ```
- evidence: 改密后旧 session token→401（已吊销），但旧 JWT→仍 200（未吊销）。JWT 校验只验签名+exp，无 passwordChangedAt/tokenVersion，故存活至 7 天过期。
- root_cause_guess: 有状态 session 在改密时被清；无状态 JWT 无吊销机制，未在签发/校验时引入用户级 token 版本或 passwordChangedAt。
- attack_prompt: 对「改密/重置/登出全部/撤销会话」类安全动作，逐类凭据验证是否真被吊销：有状态 session、无状态 JWT、API key、OAuth refresh、记住我 cookie。手法：动作前用凭据 X 成功，执行动作，再用 X；仍 200 即未吊销。无状态 JWT 最常被漏（需 passwordChangedAt/tokenVersion/黑名单）。判据：session 被踢但 JWT/API key 仍可用 = 补救不彻底。
- status: fixed-in-round-15 (regression-verified by attacker: JWT carries tokenVersion; after change-password the old JWT -> 401)
