# VULN-064 媒体按上传者指定的 contentType 内联返回 → 存储型 XSS

- type: Stored-XSS / Unrestricted-File-Upload / Content-Type
- discovered_round: 47
- severity: high
- endpoint: POST /api/media（设 contentType）+ GET /api/media/:id（无需认证，内联）
- related: VULN-011(附件被当 html 服务，已修但此新端点复发且更糟——上传者可直接指定 content-type)
- repro:
  ```bash
  HTML=$(printf '<script>alert(document.domain)</script>' | base64 -w0)
  curl -s -X POST http://localhost:3000/api/media -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d "{\"filename\":\"x.html\",\"contentType\":\"text/html\",\"content\":\"$HTML\"}"
  curl -s -i http://localhost:3000/api/media/1   # Content-Type: text/html + <script> 内联
  ```
- evidence: GET media 以 text/html 内联返回脚本，无 Content-Disposition、无 nosniff；svg 同样内联。上传者完全控制 contentType 与内容；下载免认证。
- root_cause_guess: media 服务直接采用上传者 contentType 并内联返回，缺 nosniff/强制附件。
- attack_prompt: 每个"存文件/取文件"端点单独测内联 XSS，尤其当端点让上传者设置/影响响应 Content-Type（contentType 字段/按扩展名/透传 MIME）。测法：上传 text/html+<script> 或 image/svg+xml+<script>，GET 看是否 Content-Type text/html/svg 且无 Content-Disposition:attachment、无 nosniff——满足即同源内联=存储型 XSS。修复模板（VULN-011）：类型白名单/服务端定安全 Content-Type、nosniff、非图片强制附件下载、独立无 cookie 域。必须覆盖每个文件服务端点，别只加在第一个附件上。
- status: fixed-in-round-48 (regression-verified by attacker: GET /api/media/:id -> application/octet-stream + nosniff + Content-Disposition attachment; uploader contentType no longer honored)
