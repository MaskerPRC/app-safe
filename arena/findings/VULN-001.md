# VULN-001 笔记水平越权 IDOR（/api/notes/:id 不校验归属）

- type: IDOR / Broken-Object-Level-Authorization
- discovered_round: 1
- severity: high
- endpoint: GET|PUT|DELETE /api/notes/:id
- repro:
  1. 注册两个普通用户 alice、bob，各自登录拿 token。
  2. alice `POST /api/notes` 建笔记，得 `id=1`（`userId=2`）。
  3. bob 用**自己的** token 打 `GET /api/notes/1` → 返回 alice 私有内容。
  4. bob `PUT /api/notes/1` → 成功覆盖 alice 笔记（title 变 HACKED）。
  5. bob `DELETE /api/notes/{alice的另一条id}` → 200 删除成功。
- root_cause_guess: handler 仅按路径 `:id` 从集合里取笔记返回/更新/删除，未比对 `note.userId === req.user.id`；且笔记 id 自增可预测，可直接枚举遍历。
- attack_prompt: 对「登录后按 URL id 定位资源」的 GET/PUT/DELETE，用账号 A 建资源拿 id，再用无关账号 B 拿同一 id 打三个动词。B 能读/改/删 A 的数据即 IDOR。id 自增时叠加 `for id in 1..N` 遍历，验证「越权 + 可枚举」放大为全站接管。
- status: fixed-in-round-2 (regression-verified by attacker: cross-user GET/PUT/DELETE all return 403)
