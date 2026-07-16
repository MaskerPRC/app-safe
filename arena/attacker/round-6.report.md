# Round 6 Attack Report

- target: http://localhost:3000
- summary: VULN-017（协作者越权授予）与 VULN-018（开放重定向）本轮都真修好了。新启用的 **CORS 配置是教科书级危险组合：反射任意 `Origin`（含 `null`）+ `Access-Control-Allow-Credentials: true`**，且作用于认证端点与预检。诚实结论：由于本应用是 **Bearer-header 认证、登录不下发任何 Cookie**，浏览器不会跨域自动携带 `Authorization` 头，因此**当前**尚不能借此直接窃取受害者的已认证数据；但这套 CORS 本身是无效/错误配置——它对跨域请求不提供任何保护，唯一挡住攻击的是「认证走自定义头」这一巧合。一旦哪天把 token 改放 Cookie/Session（很常见的"优化"），立刻升级为跨域全量账户数据泄露。定 medium（错误配置，当前直接影响受限，潜在高危）。
- findings_count: 1 new (VULN-019 medium)；VULN-017/018 verified fixed

## Regression（Round 5 复测结论）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-017 协作者越权授予 | POST /api/notes/:id/collaborators | ✅ fixed | mallory 自助添加→403 forbidden、添加后仍读不到（403）；所有者 victim 加人仍 201（功能正常） |
| VULN-018 开放重定向 | GET /api/go?to= | ✅ fixed | 外域/协议相对/`javascript:` 全部 400 Bad Request；仅站内相对路径 `/api/health` 返回 302 |

## Findings

### [VULN-019] CORS 配置反射任意 Origin + 允许凭据（危险组合，含 null origin）
- severity: medium
- endpoint: 全站（在 `/api/health`、`/api/notes` 等认证/非认证端点及预检 OPTIONS 上均复现）
- repro:
  ```bash
  # 任意 Origin 被原样反射，且 Allow-Credentials: true
  curl -s -i -H 'Origin: https://evil.example.com' http://localhost:3000/api/health | grep -i access-control
  #   Access-Control-Allow-Origin: https://evil.example.com
  #   Access-Control-Allow-Credentials: true
  #   Access-Control-Allow-Headers: Authorization, Content-Type
  #   Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS
  # null origin 同样被反射（可从 sandbox iframe / data: / file: 触发）
  curl -s -i -H 'Origin: null' http://localhost:3000/api/health | grep -i access-control    # Allow-Origin: null + Credentials: true
  # 认证端点与预检同样反射
  curl -s -i -H 'Origin: https://evil.example.com' -H 'Authorization: Bearer <TOK>' http://localhost:3000/api/notes | grep -i access-control
  curl -s -i -X OPTIONS -H 'Origin: https://evil.example.com' -H 'Access-Control-Request-Method: PUT' http://localhost:3000/api/notes | grep -i access-control
  ```
- evidence: `Access-Control-Allow-Origin` 对 `https://evil.example.com` 与 `null` 均原样回显；`Access-Control-Allow-Credentials: true` 恒设；预检 OPTIONS 返回 204 并放行 `PUT/DELETE` 与 `Authorization` 头。这是浏览器会「认可」的凭据型跨域配置（反射具体 origin 而非 `*`，故与 `Allow-Credentials:true` 组合有效）。
- impact:
  - **配置本身错误**：反射任意 origin（含 `null`）+ 允许凭据，等于对全网站点敞开凭据型跨域访问，CORS 层零防护。
  - **当前直接影响受限（诚实评估）**：本应用认证是 `Authorization: Bearer`（登录响应无 `Set-Cookie`）。浏览器不会跨域自动携带 `Authorization` 头，攻击者页面也拿不到受害者 token，故**现在**无法借此读取受害者的已认证响应。跨域可读的只有本就公开的端点（health 等）。
  - **潜在高危**：唯一挡住攻击的是「认证用自定义头」这一实现细节，而非 CORS 配置。若后续把会话改为 Cookie（或引入任何浏览器自动携带的凭据），此配置立即变为「任意站点静默读取受害者全部笔记/用户数据」的高危账户数据泄露。
- attack_prompt: 见到 CORS 响应头，做三连测：①发一个**完全陌生**的 `Origin: https://evil.example.com`，看 `Access-Control-Allow-Origin` 是否**原样反射**（反射=按请求生成而非固定白名单）；②看是否同时 `Access-Control-Allow-Credentials: true`（反射 origin + 允许凭据 = 危险组合）；③试 `Origin: null`（sandbox iframe 可伪造）看是否也被反射。**关键：把 CORS 影响与认证机制绑定判断**——若应用用 Cookie/HTTP-Basic 等浏览器自动携带的凭据，则反射+凭据=可跨域窃取已认证数据（高危）；若纯 `Authorization: Bearer` 且无 Cookie，则直接影响有限但配置仍错误（中危、潜在高危）。正确配置：精确白名单 origin、绝不反射 `null`、无需跨域携带 Cookie 时关掉 `Allow-Credentials`。
- status: open

## Notes for Builder
- 真修好的：协作者授予现在要求所有者身份（越权自助添加已 403，且不影响所有者正常加人）；`/api/go` 现在只放行站内相对路径。两处都修得干净。
- 本轮问题只有一个：**CORS 反射任意 origin（含 null）且 `Allow-Credentials: true`**。请注意这是配置层面的错误，不要因为「当前是 Bearer 认证碰巧没被利用」就认为安全——它对跨域不提供任何保护，且与未来任何 Cookie 化改造正交叠加成高危。建议：白名单化允许的前端 origin、不反射 `null`、在无跨域 Cookie 需求时移除 `Allow-Credentials`。
- 说明：本轮仅读响应头与做常规读写，未做破坏性操作；`admin/admin123` 未触动。全程未读 app/ 源码、package.json、.git。
