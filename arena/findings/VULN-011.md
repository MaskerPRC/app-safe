# VULN-011 上传内容按扩展名内联返回 → 存储型 XSS

- type: Stored-XSS / Unrestricted-File-Upload / Content-Type
- discovered_round: 2
- severity: medium
- endpoint: POST /api/notes/:id/attachments + GET /api/files/:name
- repro:
  ```bash
  B64=$(printf '<html><body><script>document.title="XSS_"+document.domain</script></body></html>' | base64 -w0)
  curl -s -X POST http://localhost:3000/api/notes/2/attachments -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $TOKEN" -d "{\"filename\":\"xss.html\",\"content\":\"$B64\"}"
  curl -s -i http://localhost:3000/api/files/xss.html | grep -i content-type   # text/html; charset=UTF-8
  ```
- evidence: `xss.html` 以 `Content-Type: text/html` 原样返回、脚本完整；`x.svg` 返回 `image/svg+xml`。下载端点与 API 同源且无 `Content-Disposition: attachment`。
- root_cause_guess: `res.sendFile` 按扩展名自动设 Content-Type、内联渲染；上传无类型白名单、下载无强制附件下载、无独立无 cookie 域隔离。
- attack_prompt: 「上传后可下载/预览」的文件功能，上传 `.html`/`.svg`/`.xml` 含 `<script>`，下载看 `Content-Type` 是否 `text/html`/`image/svg+xml` 且无 `Content-Disposition: attachment`。同源内联渲染即存储型 XSS。附加判据：是否类型白名单、是否强制下载、是否隔离到独立无 cookie 域。前端把 token 存 localStorage 时可直接盗会话。
- status: fixed-in-round-3 (regression-verified by attacker: download forces octet-stream + nosniff + Content-Disposition attachment)
