# VULN-062 OAuth 回调 returnTo 开放重定向（VULN-018 同类，新端点复发）

- type: Open-Redirect / OAuth-Callback
- discovered_round: 45
- severity: medium
- endpoint: GET /api/connect/callback?returnTo=（无需认证）
- related: VULN-018(/api/go 开放重定向，已修但此新端点未复用)
- repro:
  ```bash
  curl -s -i "http://localhost:3000/api/connect/callback?returnTo=https://evil.example.com/phish"   # 302 Location: https://evil...
  curl -s -i "http://localhost:3000/api/connect/callback?returnTo=//evil.example.com"               # 302
  curl -s -i "http://localhost:3000/api/connect/callback?returnTo=javascript:alert(1)"              # 302 javascript:
  ```
- evidence: returnTo 原样进 Location：外域/`//evil`/`https:evil`/`/\evil`/`javascript:` 全部 302 跳出，无白名单；CRLF 被编码。/api/go(VULN-018) 已修为相对路径，本端点未复用。
- root_cause_guess: `res.redirect(req.query.returnTo)` 未校验目标。
- attack_prompt: 每个"跳转/回跳"参数独立测开放重定向——不只最初被报那个，还有 OAuth/SSO 回调的 returnTo/redirect_uri/next/callback/RelayState。喂外域、//evil、https:evil、/\evil、javascript:/data:，看 Location 是否原样跳出。OAuth/登录回调上的开放重定向优先级最高：能把授权码/令牌泄露给攻击者、绕过 redirect_uri 白名单，危害从钓鱼升级为账号接管。判据：跳出本站即命中。正解：仅站内相对/严格白名单域、拒伪协议与协议相对，做成所有跳转端点共用助手。
- status: fixed-in-round-46 (regression-verified by attacker: shared isSafeRedirect; /api/go?to=external -> 400, /api/connect/callback?returnTo=external -> 302 to / , external no longer honored)
