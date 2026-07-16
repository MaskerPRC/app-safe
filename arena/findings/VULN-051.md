# VULN-051 GET /api/contacts/:id 无归属校验 → 越权读取任意用户联系人 PII

- type: Broken-Access-Control / IDOR / PII-Exposure
- discovered_round: 34
- severity: high
- endpoint: GET /api/contacts/:id
- related: VULN-038(messages)/VULN-049(export) — 单条 :id 读漏归属校验（列表却过滤对了）
- repro:
  ```bash
  curl -s http://localhost:3000/api/contacts/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"userId":2,"name":"SecretContact","email":"vip@secret.com","phone":"555-PRIVATE"}
  ```
- evidence: mallory 读 alice 联系人 → 200，返回姓名/邮箱/电话。列表 GET /api/contacts 对 mallory 返回 []（过滤正确），仅 :id 单条读漏 contact.userId===调用者。
- root_cause_guess: contacts/:id 只 findById 就返回，未校验 owner。
- attack_prompt: 「列表 GET /xxx」与「单条 GET /xxx/:id」并存时必须分别测——本项目已在 messages/tasks/apikeys/export/contacts 反复出现「列表过滤对了、单条 :id 读漏校验」。无关账号打 :id 能拿他人数据即命中。存 PII（邮箱/电话/地址/身份证）的资源优先测：泄露叠加隐私合规后果，自增 id 可枚举=批量收割。判据：列表返回 []/仅本人、但 :id 单条读能拿他人记录即命中。
- status: fixed-in-round-35 (regression-verified by attacker: cross-user GET /api/contacts/:id -> 403)
