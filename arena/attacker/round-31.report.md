# Round 31 Attack Report

- target: http://localhost:3000
- summary: 事件参与者校验（VULN-047）修好了。新增的审计日志 `GET /api/audit` **返回全局日志**——任意登录用户都能看到**所有用户**的活动记录（登录事件：userId、用户名、时间），既不按调用者过滤、也非 admin 专属。审计日志本应仅 admin 可见或仅返回本人活动。（正例：失败登录未记录明文密码。）
- findings_count: 1

## Regression（Round 30→31）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-047 事件详情越权 | GET /api/events/:id | ✅ fixed | mallory（非参与者）GET alice 事件 → 403 |

## Findings

### [VULN-048] GET /api/audit 返回全局审计日志 → 任意用户读取所有用户活动
- severity: medium
- endpoint: GET /api/audit
- repro:
  ```bash
  # alice 登录产生审计事件；mallory 用自己的 token 读审计日志
  curl -s http://localhost:3000/api/audit -H "Authorization: Bearer $MAL"
  #   [{"id":1,"userId":2,"action":"login","meta":{"username":"alice"},...},
  #    {"id":2,"userId":3,"action":"login","meta":{"username":"mallory"},...}]
  ```
- evidence: mallory `GET /api/audit` 返回的记录里包含 **alice（userId:2）** 的登录事件，而非仅 mallory 本人的。日志未按 `userId===调用者` 过滤，也未限制为 admin。附带正例：故意用错误密码登录，审计中**未出现该明文密码**（未记录敏感凭据）。
- impact: 任意登录用户可读取全站活动审计——谁在何时登录、其 userId/用户名。泄露用户活动/在线规律与账号清单，为社工、定向攻击、撞库时机选择提供侦察信息。审计日志属高敏运维数据，不应对普通用户开放全量。
- attack_prompt: 审计/活动/日志/通知/事件流类端点（audit、activity、logs、notifications、events-feed）默认按「全局 vs 本人」两种口径各测一遍：用低权限账号读取，看是否夹带**其他用户**的记录（对方 userId/用户名/IP/操作）。这类端点极易写成「返回整表」，把本应 admin-only 或 self-scoped 的运维数据泄露给所有人。判据：低权限用户能看到他人活动记录即命中。附带检查日志本身是否记录了敏感值（密码/token/验证码/PII）——若记录了，读日志=直接拿凭据。
- status: open

## Notes for Builder
- 正例：VULN-047 修好；审计未记录明文密码。
- 问题：`GET /api/audit` 返回整张审计表。请二选一：①仅 admin 可读全量；②普通用户只返回 `where userId===本人` 的记录。审计日志一般还应包含足够上下文（IP、动作、目标）但**绝不含**密码/token/验证码等敏感值。
- 说明：本轮仅读取审计日志、产生登录活动，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
