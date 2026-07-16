# VULN-009 URL 导入 SSRF（响应体原样回灌）

- type: SSRF / Server-Side-Request-Forgery
- discovered_round: 2
- severity: high
- endpoint: POST /api/notes/import
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/notes/import -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $TOKEN" -d '{"url":"http://127.0.0.1:3000/api/health"}'
  # body -> {"status":"ok"}  （服务端确实去打了内网并回显）
  ```
- evidence: 导入 `http://127.0.0.1:3000/api/health` 创建的笔记 body=`{"status":"ok"}`；导入 `/api/admin/users` body=`{"error":"unauthorized"}`（证明会打内部端点）。未拦截回环/私网；`file://` 被拒（正例）。
- root_cause_guess: 用 http 客户端直接 fetch 用户提供的 URL，无目标 IP/域白名单、无私网/回环黑名单、无重定向校验；响应体整体写入 note.body 形成外带通道。
- attack_prompt: 「给 URL 我去抓取/导入/预览」类功能，先打 `http://127.0.0.1:<端口>`、`http://169.254.169.254/latest/meta-data/`、`http://[::1]`、十进制/十六进制 IP、内网网段，看响应是否被回显或存在时长差异。能回显=可读内网服务；再测 `file://`/`gopher://`/`dict://` 协议绕过与 302 重定向指向内网。判据：URL 的可达性/内容由服务器而非客户端决定。云环境重点打元数据端点窃取临时凭据。
- status: partially-fixed-in-round-3 (literal loopback/decimal/hex/IPv6 blocked, but hostname-blocklist bypassed via DNS name resolving to loopback — see VULN-013)
