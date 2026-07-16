# VULN-003 Mass-Assignment 提权：PUT /api/users/me 盲合并 role/id/username

- type: Mass-Assignment / Privilege-Escalation
- discovered_round: 1
- severity: critical
- endpoint: PUT /api/users/me
- repro:
  1. 普通用户 bob 提交 `{"bio":"pwn","role":"admin","id":999,"username":"bob2"}`。
  2. 响应即变为 `{"id":999,"username":"bob2","role":"admin",...}`。
  3. 以 `bob2/pw2` 重新登录 → `{"user":{"id":999,"username":"bob2","role":"admin"}}`。
  4. 另测 carol 提交 `{"id":2}` → 成功与 alice 同 id，破坏主键唯一性（`GET /api/users/2` first-match 返回 alice）。
- root_cause_guess: handler 把请求体整体 `Object.assign` 进当前 user，未限制可改字段白名单（应只允许 `bio` 等非敏感字段）。注意 `/register` 已剥离 `role`，但此处未做，形成不一致。
- attack_prompt: 对任何「更新我的资料」接口，塞入文档未提及的敏感字段：`role/isAdmin/id/userId/username/email/verified/balance/passwordHash`，提交后重新登录或重拉自身对象核对哪些被采纳。`role`/权限位被写=提权；`id`/主键被写=可制造冲突或劫持。重点对比「注册」与「改资料」是否共用同一字段白名单，不一致处即漏洞。
- status: fixed-in-round-2 (regression-verified by attacker: role/id/username in body ignored)
