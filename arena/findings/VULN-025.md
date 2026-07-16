# VULN-025 头像 URL 抓取 SSRF（新抓取器未复用 import 的 SSRF 防护，响应回显）

- type: SSRF / Server-Side-Request-Forgery
- discovered_round: 11
- severity: high
- endpoint: PUT /api/users/me/avatar（抓取）+ GET /api/users/:id/avatar（回显）
- related: VULN-009 / VULN-013（import SSRF，已在 R5 用 resolve+pin 修好——但本抓取器未复用）
- repro:
  ```bash
  curl -s -X PUT http://localhost:3000/api/users/me/avatar -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"url":"http://127.0.0.1:3000/api/health"}'   # {"ok":true,"bytes":15}
  curl -s "http://localhost:3000/api/users/2/avatar" -H "Authorization: Bearer $MAL"   # {"avatar":"{\"status\":\"ok\"}"}
  ```
- evidence: 127.0.0.1 / [::1] / 0.0.0.0 / localtest.me(DNS 回环) / example.com 全部抓取成功并可通过 GET avatar 回显；`127.0.0.1:3000/api/admin/users` 回显 `{"error":"unauthorized"}` 证明服务端代发；仅 `file://` 被拦。GET avatar 需登录，但攻击者读自己头像即可，鉴权非缓解。
- root_cause_guess: 新增头像抓取器直接 fetch 用户 URL，未复用 import 的「解析 IP→判私网/保留段→pin→禁重定向」；响应体存下并原样回显形成外带。
- attack_prompt: 一个应用里有多个「服务端按 URL 抓取」的功能（import/头像/webhook/预览/图片代理/回调）时，每个都当全新 SSRF 目标从头测——别假设一处修好其它就安全（防护常只加在最初被报的端点）。对每个抓取点打 `http://127.0.0.1:<port>`、`[::1]`、`0.0.0.0`、解析到内网的域名(`localtest.me`/`127.0.0.1.nip.io`)、十进制/十六进制 IP、`file://`、302 重定向到内网；再找「回显抓取结果」的读取端点确认响应可读回(=内网数据外带)。判据：目标可达性/内容由服务器决定即命中。修复应抽成统一出站封装，所有抓取功能共用。
- status: fixed-in-round-12 (regression-verified by attacker: avatar fetch of 127.0.0.1 and localtest.me both rejected via unified safeFetch)
