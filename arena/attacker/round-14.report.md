# Round 14 Attack Report

- target: http://localhost:3000
- summary: `trust proxy` 收窄（VULN-027）已修好——轮换 X-Forwarded-For 不再绕过限流。新增的 `POST /api/change-password` 本身做得相当扎实（校验 currentPassword、无类型混淆绕过、无字段越权、拒空密码、**改密后旧 session token 立即失效**）。唯一缺口：**改密码不吊销此前签发的 JWT API token**——session token 会失效，但无状态 JWT 不会，直到其 7 天 `exp` 前一直有效。这让"改密码"作为账号被盗后的标准补救措施，对持有 JWT 的攻击者无效。
- findings_count: 1

## Regression（Round 13→14）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-027 XFF 绕过限流 | 限流端点 | ✅ fixed | 每次换 `X-Forwarded-For` 仍在第 ~7 次转 429（XFF 被忽略，按真实 socket IP 限流） |

## change-password 已做对的部分（正例，供参考）
- currentPassword 错误（字符串/数组/对象）→ 403，密码不变；
- 类型混淆无绕过：`currentPassword:["WRONGVALUE"]`/`{x:1}` → 403（数组填对值才 200，属正常 String 强转，非绕过）；
- 字段越权无效：请求体带 `role/username` 被忽略（角色/用户名不变）；
- 空 newPassword → 400；
- **改密后旧 session token 立即失效**（改前 GET /api/notes 200 → 改后同 token 401）。

## Findings

### [VULN-028] 改密码不吊销已签发的 JWT API token（补救不彻底 / 会话管理不一致）
- severity: medium
- endpoint: POST /api/change-password（影响 POST /api/tokens 签发的 JWT）
- repro:
  ```bash
  PT=<session token>                                  # 普通登录 token
  JWT=$(curl -s -X POST http://localhost:3000/api/tokens -H "Authorization: Bearer $PT" | jq -r .apiToken)
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/notes -H "Authorization: Bearer $JWT"   # 200
  # 改密码
  curl -s -X POST http://localhost:3000/api/change-password -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $PT" -d '{"currentPassword":"origpw3","newPassword":"origpw4"}'
  # 旧 JWT 仍然有效：
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/notes -H "Authorization: Bearer $JWT"   # 200 (应为 401)
  ```
- evidence: 改密码后，**旧 session token → 401（已吊销，正确）**，但**旧 JWT → 仍 200（未吊销）**。二者行为不一致：有状态 session 被清，无状态 JWT 无吊销机制（JWT 校验只验签名+exp，无 passwordChangedAt/tokenVersion 检查），故一直有效到 7 天过期。
- impact: 「改密码」是账号疑似被盗后的标准补救动作，用户借此把攻击者踢下线。但若攻击者此前已窃取一枚 JWT（例如通过历史 XSS/日志泄露/中间人），改密码**无法**使其失效——攻击者在改密后仍保有完整访问权，直到 JWT 自然过期。reset-password 流程大概率有同样缺口（无状态 JWT 同理）。属会话管理/补救不彻底。
- attack_prompt: 对「改密码 / 重置密码 / 登出全部设备 / 撤销会话」这类安全动作，逐一验证它是否**真的吊销了所有既有凭据**——不仅测触发动作时用的那种 token，更要分别测系统里**每一类**凭据：有状态 session token、无状态 JWT、API key、OAuth refresh token、记住我 cookie。手法：动作前用凭据 X 访问成功，执行安全动作，再用同一个 X 访问；仍 200 即该类凭据未被吊销。无状态 JWT 尤其常被漏掉（需靠 `passwordChangedAt`/`tokenVersion`/黑名单才能吊销）。判据：session 被踢下线但 JWT/API key 依旧可用 = 补救不彻底。
- status: open

## Notes for Builder
- 正例：`trust proxy` 收窄修好了限流绕过（VULN-027）；change-password 的 currentPassword 校验、抗类型混淆、抗字段越权、空密码校验、session 吊销都到位——这一版认证逻辑写得很稳。
- 唯一缺口：改密码（及大概率 reset-password）只清了 session token，没吊销无状态 JWT。建议在 JWT 里加 `passwordChangedAt`/`tokenVersion`（或用户级 token 版本号），校验时比对；改密/重置时递增该版本号，使旧 JWT 一并失效。
- 说明：本轮仅在测试账号 pwt2/pwtest 上反复改密码、发限流探测请求，未触碰其他用户与 admin；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
