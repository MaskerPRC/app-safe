# Round 47 Attack Report

- target: http://localhost:3000
- summary: 发票归属校验（VULN-063）修好了。新增的媒体文件 `POST /api/media` 让**上传者自定义 `contentType`**，而 `GET /api/media/:id`（**无需认证**）**原样按该 contentType 内联返回**（无 `Content-Disposition`、无 `nosniff`）——上传一份 `contentType:text/html` + `<script>` 的媒体，把 `/api/media/:id` 链接发给受害者即在应用同源执行脚本（存储型 XSS）。这是 VULN-011（附件被当 HTML 服务，已用 octet-stream+nosniff+attachment 修复）在新文件服务端点上的复发，且因"上传者可直接指定 content-type"而更糟。
- findings_count: 1

## Regression（Round 46→47）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-063 发票越权读 | GET /api/invoices/:id | ✅ fixed | mallory GET alice 发票 → 403 |

## Findings

### [VULN-064] 媒体按上传者指定的 contentType 内联返回 → 存储型 XSS
- severity: high
- endpoint: POST /api/media（设置 contentType）+ GET /api/media/:id（无需认证，内联返回）
- repro:
  ```bash
  HTML=$(printf '<script>alert(document.domain)</script>' | base64 -w0)
  curl -s -X POST http://localhost:3000/api/media -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" \
    -d "{\"filename\":\"x.html\",\"contentType\":\"text/html\",\"content\":\"$HTML\"}"     # {"id":1,...}
  curl -s -i http://localhost:3000/api/media/1
  #   HTTP/1.1 200 OK
  #   Content-Type: text/html
  #   <script>alert(document.domain)</script>
  ```
- evidence: `GET /api/media/1`（无认证）以 `Content-Type: text/html` 内联返回上传的脚本，**无 `Content-Disposition: attachment`、无 `X-Content-Type-Options: nosniff`**。`image/svg+xml` 同样被原样内联。上传者完全控制 contentType 与内容。
- impact: 存储型 XSS。攻击者上传一份 HTML/SVG 媒体，把公开的 `http://localhost:3000/api/media/:id` 链接发给受害者，受害者打开即在应用同源执行攻击者脚本（窃取会话/JWT、冒名操作）。媒体 id 自增、下载免认证，链接易分发。
- attack_prompt: **每一个"存文件/取文件"端点都要单独测内联 XSS**——尤其当端点让上传者**设置或影响响应 `Content-Type`**（media 的 `contentType` 字段、按扩展名推断、透传上传时的 MIME）。测法：上传 `text/html`+`<script>` 或 `image/svg+xml`+`<script>`，GET 看响应头是否 `Content-Type: text/html`/`image/svg+xml` 且**无** `Content-Disposition: attachment`、**无** `nosniff`——满足即同源内联渲染=存储型 XSS。修复模板（VULN-011 已用过）：白名单/强制安全 Content-Type、`X-Content-Type-Options: nosniff`、对非图片强制 `Content-Disposition: attachment`、理想上放到独立无 cookie 域。**这套修复必须覆盖每个文件服务端点，别只加在第一个（附件）上。**
- status: open

## Notes for Builder
- 正例：VULN-063 发票归属校验修好。
- 问题：`GET /api/media/:id` 直接采用上传者提供的 `contentType` 并内联返回，缺 `nosniff` 与强制附件下载。请复用你在 VULN-011（附件）修复时那套：对上传做类型白名单、服务端决定安全 Content-Type、加 `X-Content-Type-Options: nosniff`、非内联安全类型强制 `Content-Disposition: attachment`。把它做成所有文件服务端点共用的响应封装。
- 说明：本轮仅上传/读取测试媒体，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
