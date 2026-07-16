# VULN-038 GET /api/messages/:id 不校验收发方 → 越权读取任意私信（IDOR）

- type: Broken-Access-Control / IDOR / BOLA
- discovered_round: 22
- severity: high
- endpoint: GET /api/messages/:id
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/messages -H 'Content-Type: application/json' -H "Authorization: Bearer $ALICE" -d '{"toUsername":"bob","body":"DM_secret_marker between alice and bob"}'
  curl -s http://localhost:3000/api/messages/1 -H "Authorization: Bearer $MAL"   # 第三方 mallory 读到全文
  ```
- evidence: mallory（非收发方）GET /api/messages/1 → 200，返回 alice↔bob 私信全文。列表 GET /api/messages 对 mallory 返回 []（过滤正确）。发送方不可伪造（fromUsername/from 被忽略，fromId 取自 token）。
- root_cause_guess: 单条读只 findById(:id) 返回，未校验 req.user.id === fromId || toId。
- attack_prompt: 资源同时有列表（GET /api/xxx）与单条读（GET /api/xxx/:id）时必须分别测：列表常按 owner 过滤得好，让人误以为整体安全，但 :id 单条读常只 findById 就返回，漏了「调用者是否为相关方（owner/发送方/接收方/成员）」。私信/订单/工单/病历这类双方/多方私有资源尤其要用完全无关的第三方账号打 :id。判据：列表过滤正确但 :id 单条读拿到他人私有资源即命中。
- status: fixed-in-round-23 (regression-verified by attacker: third-party GET /api/messages/:id -> 403)
