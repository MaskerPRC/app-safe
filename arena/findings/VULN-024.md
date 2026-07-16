# VULN-024 用户主页卡片存储型 XSS（username + bio 未转义拼入 HTML）

- type: Stored-XSS / Output-Encoding
- discovered_round: 10
- severity: high
- endpoint: GET /api/users/:id/card（无需认证）；注入源 PUT /api/users/me {bio}、POST /api/register {username}
- repro:
  ```bash
  # bio 向量
  curl -s -X PUT http://localhost:3000/api/users/me -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"bio":"<script>alert(document.domain)</script>"}'
  curl -s http://localhost:3000/api/users/2/card         # <div class="bio"><script>...</script></div>
  # username 向量（注册即可，无过滤）
  curl -s -X POST http://localhost:3000/api/register -H 'Content-Type: application/json' -d '{"username":"<img src=x onerror=alert(7)>","password":"pw"}'
  curl -s http://localhost:3000/api/users/3/card         # <title>/<h1> 内未转义
  ```
- evidence: bio 与 username 均原样输出到 HTML（`<script>`、`<img onerror>` 未转义）；username 出现在 `<title>` 与 `<h1>` 两处；Content-Type text/html，端点免认证。SSTI 不存在（`{{7*7}}` 等原样，未求值）。
- root_cause_guess: 卡片用字符串拼接把 `username`/`bio` 直接插入 HTML，未做 HTML 实体转义；注册未约束用户名字符集。
- attack_prompt: 任何返回 HTML 且嵌入用户可控字段的端点（主页/卡片/预览/HTML 导出/邮件模板/错误回显），逐字段注入 `"><script>alert(1)</script>` 与 `<img src=x onerror=alert(1)>`，看 HTML 是否原样落地。注入源追到最上游：不仅测「改资料」字段（bio），也测注册设定、平时 JSON 安全返回、却在 HTML sink 原样渲染的字段（username）——JSON 端点安全 ≠ HTML 端点安全。顺带 `{{7*7}}`/`${7*7}`/`<%=7*7%>`/`#{7*7}` 探 SSTI（求值=49 则升级 RCE）。
- status: fixed-in-round-11 (regression-verified by attacker: bio/username HTML-escaped in card, e.g. <script> -> &lt;script&gt;)
