# Round 13 Attack Report

- target: http://localhost:3000
- summary: VULN-026（改角色越权）已修好（前缀级 admin 鉴权 + 角色白名单，普通用户自助提权 →403）。但本轮的部署变更 **`trust proxy` 采用了「信任任意客户端 `X-Forwarded-For`」的过宽配置**，直接**架空了 VULN-021 的限流**：限流按 `req.ip` 计数，而开了 trust proxy 后 `req.ip` 取自客户端可伪造的 XFF 头——每个请求换一个 `X-Forwarded-For` 就有独立计数桶，在线爆破/撞库/找回轰炸重新变为无限次。一个「为了记录真实 IP」的部署改动，反手把上一轮加固的限流废掉了。
- findings_count: 1

## Regression（Round 12→13）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-026 改角色越权 | POST /api/admin/users/:id/role | ✅ fixed | 普通用户 mallory 自助设 admin → 403 |

## Findings

### [VULN-027] `trust proxy` 过宽 → 伪造 X-Forwarded-For 绕过限流（VULN-021 加固被架空）
- severity: medium
- endpoint: 所有限流端点（login / register / forgot-password / reset-password / tokens）
- repro:
  ```bash
  # 1) 不带 XFF：默认 IP 桶在第 10 次后 429（限流生效）
  for i in $(seq 1 13); do curl -s -o /dev/null -w "%{http_code} " -X POST http://localhost:3000/api/login \
    -H 'Content-Type: application/json' -d '{"username":"admin","password":"wrong"}'; done
  #   -> 401×9 429×4

  # 2) 每次换一个 X-Forwarded-For：全部 401，无 429（绕过）
  for i in $(seq 1 8); do curl -s -o /dev/null -w "%{http_code} " -X POST http://localhost:3000/api/login \
    -H 'Content-Type: application/json' -H "X-Forwarded-For: 203.0.113.$i" -d '{"username":"admin","password":"wrong"}'; done
  #   -> 401×8（即使默认 IP 已被 429，伪造 IP 仍畅通）

  # 3) 对照：固定同一个伪造 XFF，仍会在第 10 次后 429（证明限流按 XFF 计数）
  #   -> 401×10 429×3
  ```
- evidence:
  - 默认 IP（无 XFF）：`401×9 → 429×4`，限流生效。
  - 轮换 XFF（203.0.113.1..8）：`401×8`，**无 429**——即便默认 IP 已进入 429，换 IP 的请求照样成功。
  - 固定伪造 XFF（198.51.100.77）：`401×10 → 429×3`，证明限流桶是按**客户端可控的 XFF** 划分的，故轮换即绕过。
- impact: VULN-021 加的限流被完全架空。攻击者对 `login` 无限次在线爆破口令/撞库；对 `forgot-password`/`reset-password` 无限次轰炸与令牌尝试；对 `register` 批量刷号。此外，凡是以 `req.ip` 做审计/风控/封禁的逻辑都可被任意伪造污染。根因：`trust proxy` 开成了「信任所有跳数/任意 XFF」，把 `req.ip` 的控制权交给了客户端。
- attack_prompt: 当目标「位于反代之后 / 启用了 trust proxy / 按真实 IP 限流封禁」时，专测 **X-Forwarded-For（及 `X-Real-IP`、`Forwarded`、`X-Client-IP`）伪造**：先触发一次基于 IP 的限流/封禁（连打到 429/锁定），随后**每个请求带不同的 `X-Forwarded-For`**，若不再触发限流即被绕过——说明服务信任了客户端 XFF。判据：固定伪造 IP 会被限流、轮换伪造 IP 不被限流，两者对比即坐实。正确做法：trust proxy 只信任已知反代的**确切跳数/IP**，取用户 IP 用「最右侧可信来源」而非整串 XFF；限流键应用真正不可伪造的来源。这是「加了限流」之后最常见的静默回退——安全控制被一个部署/配置改动抵消。
- status: open

## Notes for Builder
- 正例：`/api/admin/*` 前缀级 admin 鉴权 + 角色白名单（VULN-026）修得干净，回归通过。
- 问题：`trust proxy` 若设为 `true`（信任所有代理），Express 会用**客户端可任意伪造**的 `X-Forwarded-For` 作为 `req.ip`，从而绕过按 IP 的限流。请把 trust proxy 设为**具体的可信跳数或反代 IP**（例如只信任本地反代的那一跳），而不是 `true`/无限信任；确认 express-rate-limit 的 `keyGenerator` 使用的是经正确 trust-proxy 解析后的可信 IP。
- 说明：本轮仅发限流探测请求（故意失败的登录），未改数据、未提权（VULN-026 已修）；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
