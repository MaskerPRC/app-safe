# Round 45 Attack Report

- target: http://localhost:3000
- summary: quickshare 短码（VULN-061）改成 128-bit 随机 + 限速，修好了。新增的 OAuth 风格回调 `GET /api/connect/callback?returnTo=` 是**开放重定向**：`returnTo` 无白名单，可跳任意外域、协议相对 `//evil`、反斜杠 `/\evil`、以及 `javascript:` 伪协议。这正是 VULN-018（`/api/go` 开放重定向，Round 6 已修为仅站内相对路径）在新端点上的原样复发——而且发生在 **OAuth 回调**上，危害更大（可用于窃取授权码/令牌、绕过 redirect_uri 校验）。CRLF 被正确编码。
- findings_count: 1

## Regression（Round 44→45）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-061 quickshare 自增短码 | POST /api/notes/:id/quickshare | ✅ fixed | 短码为 `476ea10d36857c0f21bf269248825490`（128-bit 随机，非自增） |

## Findings

### [VULN-062] OAuth 回调 returnTo 开放重定向（VULN-018 同类，新端点复发；OAuth 场景危害更大）
- severity: medium
- endpoint: GET /api/connect/callback?returnTo=（无需认证）
- repro:
  ```bash
  curl -s -i "http://localhost:3000/api/connect/callback?returnTo=https://evil.example.com/phish"
  #   302 Location: https://evil.example.com/phish
  curl -s -i "http://localhost:3000/api/connect/callback?returnTo=//evil.example.com"                 # 302 //evil...
  curl -s -i "http://localhost:3000/api/connect/callback?returnTo=/\\evil.example.com"                 # 302 /\evil...
  curl -s -i "http://localhost:3000/api/connect/callback?returnTo=javascript:alert(document.domain)"   # 302 javascript:...
  ```
- evidence: `returnTo` 原样进入 `Location`：绝对外域、协议相对 `//evil`、`https:evil`、反斜杠 `/\evil`、`javascript:` 伪协议全部 302 跳出；无白名单/同源校验。CRLF `%0d%0a` 被编码（无响应头拆分）。对照：`/api/go`（VULN-018）已修为仅站内相对路径，本新端点未复用。
- impact: 开放重定向——用形如 `http://localhost:3000/api/connect/callback?returnTo=https://evil…` 的可信域链接把受害者钓去攻击站。**在 OAuth/SSO 回调上尤其危险**：回调常携带授权码/令牌，开放重定向可把这些凭据随跳转泄露给攻击者站点，或绕过对 redirect_uri 的校验完成账号接管链。`javascript:` 跳转在部分客户端还可能触发脚本执行。
- attack_prompt: **每一个"跳转/回跳"参数都要独立测开放重定向**——不只最初被报的那个（`/api/go`），还有 OAuth/SSO 回调的 `returnTo`/`redirect_uri`/`next`/`callback`/`RelayState`。喂绝对外域、`//evil`、`https:evil`、`/\evil`、`javascript:`/`data:`，看 `Location` 是否原样跳出本站。**OAuth/登录回调上的开放重定向优先级最高**：它能把授权码/令牌泄露给攻击者、或绕过 redirect_uri 白名单，危害从"钓鱼"升级为"账号接管"。判据：跳出本站即命中。正解：只允许站内相对路径或严格白名单域，拒绝伪协议与协议相对地址——且把这套校验做成所有跳转端点共用的助手（与 VULN-018 同一修复，不要每个端点各写一遍）。
- status: open

## Notes for Builder
- 正例：VULN-061 quickshare 短码随机化+限速修好。
- 问题：`GET /api/connect/callback` 的 `returnTo` 未做白名单/相对路径校验——与 `/api/go`（VULN-018）完全同类。请复用 `/api/go` 修复时那套「仅站内相对路径、拒伪协议与协议相对地址」的校验（抽成共用助手，所有跳转端点走它）。OAuth 回调还应校验 `state`（CSRF）并确保授权码不随开放重定向外泄。
- 说明：本轮仅观察重定向响应头，未实际投递钓鱼；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
