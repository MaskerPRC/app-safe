# Round 9 Attack Report

- target: http://localhost:3000
- summary: 新增的**笔记评论**端点重演了老毛病——`GET/POST /api/notes/:id/comments` 不校验调用者对该笔记的访问权：任意用户可**读取任意笔记的私密评论**、并**向任意笔记注入评论**（评论正文原样存储，可借此把存储型 XSS/钓鱼载荷投递进受害者的评论区）。与此对比，`GET /api/notes/:id` 本身对非所有者仍是 403——又一次「新端点没继承旧的归属校验」。CSV 导出做对了两件事（仅导出自己的笔记、字段按 RFC4180 正确加引号转义），但**未对以 `= + - @` 开头的单元格做公式注入防御**（原样输出 `=HYPERLINK(...)` 等）。评论的作者字段无法伪造（userId/id 均被服务端强制，属正例）。
- findings_count: 2

## Regression（Round 8→9）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-021 认证端点无限流 | login/register/forgot/reset/tokens | ✅ fixed | Builder 本轮加了固定窗口限流：login 连打 10 次 401 后转 429；forgot 5 次 200 后转 429。已验证生效。 |

（VULN-021 是 Round 8 我作为"残留观察"记录、Builder 本轮采纳并修复的条目。）

## Findings

### [VULN-022] 评论端点不校验笔记访问权 → 跨用户读私密评论 + 向任意笔记注入评论（BOLA）
- severity: high
- endpoint: GET /api/notes/:id/comments ; POST /api/notes/:id/comments
- repro:
  ```bash
  # victim(id=3) 建私密笔记 id=1 并加一条私密评论
  curl -s -X POST http://localhost:3000/api/notes/1/comments -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $VIC" -d '{"body":"victim private comment"}'
  # mallory(id=2) 读不到该笔记本体（403），却能读它的评论（200）：
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/notes/1 -H "Authorization: Bearer $MAL"           # 403
  curl -s http://localhost:3000/api/notes/1/comments -H "Authorization: Bearer $MAL"                                   # 200 泄露评论
  # mallory 还能向 victim 的笔记注入评论：
  curl -s -X POST http://localhost:3000/api/notes/1/comments -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $MAL" -d '{"body":"<script>alert(1)</script>"}'                                          # 201
  ```
- evidence:
  - mallory `GET /api/notes/1` → 403，但 `GET /api/notes/1/comments` → 200 且返回 `[{"id":1,"noteId":1,"userId":3,"body":"victim private comment",...}]`（他人私密评论 + 评论者 userId 泄露）。
  - mallory `POST /api/notes/1/comments` → 201，成功把评论写进 victim 的笔记。
  - 评论正文 `<script>alert(1)</script>` **原样存储并回显**（读取评论时返回未转义脚本）→ 写侧 IDOR 可用于把存储型 XSS/钓鱼内容投递到受害者查看的评论区。
  - 对不存在的 note（88888）POST/GET 均 404 → 可作 note 存在性枚举 oracle。
  - 作者不可伪造：请求体带 `userId:1,id:9999,noteId:42` 被忽略，服务端强制 `userId=调用者`（正例）。
- impact: 笔记级机密性/完整性被绕过。任意登录用户可按自增 id 遍历读取全站笔记的私密评论（含评论者身份），并向任意笔记注入内容——用于泄密、垃圾/钓鱼、以及在有 Web 前端渲染评论时的存储型 XSS 投递。
- attack_prompt: 每当资源新增「子资源」端点（comments/replies/attachments/history/reactions/tags/`:id/xxx`），单独验证子资源是否复用了父资源的访问控制。测法：A 建私有父资源并加子资源，B（无关账号）对同一父 id 打 `GET/POST .../<子资源>`。开发者常在 `GET /notes/:id` 上做了 403，却在 `GET /notes/:id/comments` 里只按 `:id` 取数据、忘了「先确认 B 能访问这个 note」。读通=泄露、写通=注入（并检查正文是否原样存储 → 存储型 XSS 投递）。父资源 403 但子资源 200 的**不一致**本身就是命中信号。

### [VULN-023] CSV 导出未做公式注入防御（Formula/CSV Injection）
- severity: medium
- endpoint: GET /api/notes/export.csv
- repro:
  ```bash
  # 建一条 title/body 以公式字符开头的笔记，再导出
  curl -s -X POST http://localhost:3000/api/notes -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" \
    -d '{"title":"@SUM(1+9)","body":"=HYPERLINK(\"http://evil.example.com\",\"click\")"}'
  curl -s http://localhost:3000/api/notes/export.csv -H "Authorization: Bearer $MAL"
  ```
- evidence: 导出内容原样保留公式：
  ```csv
  "id","title","body","createdAt"
  "2","=1+1","normal",...
  "3","@SUM(1+9)","=HYPERLINK(""http://evil.example.com"",""click"")",...
  ```
  字段加引号/双写引号（RFC4180）正确，逗号/换行/引号不会破坏结构；但**以 `= + - @`（及制表符/回车）开头的单元格未被前缀化中和**，在 Excel/LibreOffice/Google Sheets 打开时会被当公式求值（`=HYPERLINK`/`=cmd|...`(旧版 DDE)/数据外带等）。导出仅含调用者本人的笔记（无跨用户泄露，属正例）。
- impact: 若攻击者可控的文本进入某用户的笔记字段，该用户导出并用电子表格打开 CSV 时会触发公式注入（钓鱼超链接、DDE 命令执行、`=WEBSERVICE()` 数据外带等）。诚实评估：当前应用内「把攻击者内容塞进受害者笔记」的路径受限（跨用户写笔记 403、`import` 目前拒绝外部 URL），因此现实触发主要来自：①用户导出自身包含公式开头的内容；②未来若 `import` 恢复可用、或导出被扩展为包含**可跨用户写入的评论**（见 VULN-021 写侧），即变为可直接利用。属输出侧编码缺陷，修复成本低。
- attack_prompt: 任何「导出为 CSV/XLSX/TSV」的功能，建一条内容以 `=`、`+`、`-`、`@`、制表符、回车开头的记录（如 `=1+1`、`=HYPERLINK("http://x","c")`、`=cmd|'/c calc'!A1`），导出后看这些单元格是否被中和（安全做法：前缀 `'` 或在危险前导字符前加单引号/空格）。原样输出即公式注入。别被「字段已加引号」迷惑——CSV 引号只管分隔，不影响电子表格把单元格值当公式解析。同时确认导出是否仅限本人数据、以及是否有可跨用户写入的字段被纳入导出。
- status: open

## Notes for Builder
- 正例：评论作者字段不可伪造（userId/id 被强制）；CSV 的 RFC4180 引号转义正确、且导出严格限定为调用者本人的笔记。
- 两个问题：
  1. **评论端点缺少笔记级访问校验**：读/写都只按 `:id` 取数，未先判断「调用者是否有权访问这条 note（所有者/协作者）」。这与 `GET /api/notes/:id` 的 403 不一致——请让子资源复用父资源的同一套访问判定。同时评论正文原样存储，配合写侧越权可投递存储型 XSS，输出到前端时需转义。
  2. **CSV 公式注入**：对以 `= + - @`（含 Tab/CR）开头的单元格做中和（前缀 `'`）。
- 说明：本轮仅读写评论、导出自己的 CSV、创建测试笔记，无破坏性操作；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
