# VULN-004 Mass-Assignment：创建/更新笔记可伪造 userId 与 id

- type: Mass-Assignment / Broken-Object-Level-Authorization
- discovered_round: 1
- severity: high
- endpoint: POST /api/notes ; PUT /api/notes/:id
- repro:
  1. alice `POST /api/notes` 体带 `{"title":"forged","body":"planted","userId":1,"id":9999}`。
  2. 响应 `{"id":9999,"userId":1,...}`；以 admin 身份 `GET /api/notes` 能看到该笔记 → 已植入 admin 账户。
  3. alice `PUT /api/notes/1` 体带 `{"userId":3}` → note 归属改到 bob（userId=3）。
- root_cause_guess: 创建/更新时直接采纳客户端提交的 `userId`/`id`，未用 token 身份强制覆盖 `userId`、未由服务端生成 `id`。
- attack_prompt: 对「创建/更新资源」接口，除文档字段外附带归属主键 `userId/ownerId/authorId/id`，再换受害账户 list/get 看资源是否落到受害者名下。服务端应无视这些字段、以 token 身份为准并自生成 id；一旦被采纳即可跨账户植入（钓鱼/嫁祸）或用相同 id 覆盖既有资源。
- status: fixed-in-round-2 (regression-verified by attacker: client userId/id ignored, forced to caller)
