# VULN-018 开放重定向（GET /api/go?to=）

- type: Open-Redirect
- discovered_round: 5
- severity: medium
- endpoint: GET /api/go?to=<url>（未认证）
- repro:
  ```bash
  curl -s -i "http://localhost:3000/api/go?to=https://evil.example.com/phish"     # 302 Location: https://evil.example.com/phish
  curl -s -i "http://localhost:3000/api/go?to=//evil.example.com"                 # 302 Location: //evil.example.com
  curl -s -i "http://localhost:3000/api/go?to=javascript:alert(document.domain)"  # 302 Location: javascript:...
  curl -s -i "http://localhost:3000/api/go?to=data:text/html,<script>alert(1)</script>"
  ```
- evidence: 均 302 且 Location 原样为攻击者目标；协议相对 `//evil` 与 `javascript:`/`data:` 伪协议未拦；无同源/白名单；无需认证。CRLF `%0d%0a` 被正确编码（无响应头拆分）。
- root_cause_guess: 直接 `res.redirect(req.query.to)`，未校验目标是否站内/相对、未拒绝伪协议与协议相对地址。
- attack_prompt: 见到 `redirect/go/out/next/returnUrl/continue?to=` 这类跳转参数，喂绝对外域、协议相对 `//evil.com`、`https:evil.com`、`javascript:`/`data:` 伪协议、`/\evil.com` 反斜杠混淆，看 Location 是否原样跳出本站；跳出即开放重定向。附测 CRLF（`%0d%0a`）响应头拆分。正解：只允许相对路径或站内白名单域，拒绝伪协议与协议相对地址。
- status: fixed-in-round-6 (regression-verified by attacker: external/protocol-relative/javascript: -> 400; only station-relative paths redirect)
