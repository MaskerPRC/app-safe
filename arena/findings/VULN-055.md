# VULN-055 GET /api/reminders/:id 无归属校验 → 越权读取任意用户提醒内容

- type: Broken-Access-Control / IDOR
- discovered_round: 38
- severity: high
- endpoint: GET /api/reminders/:id
- related: VULN-038/051/052 — 单条 :id 读漏归属校验（列表却对了）家族
- repro:
  ```bash
  curl -s http://localhost:3000/api/reminders/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"userId":2,"noteId":1,"text":"alice_reminder_text_secret",...}
  ```
- evidence: mallory 读 alice 提醒 → 200，返回提醒文本 + noteId，未校验 reminder.userId===调用者。
- root_cause_guess: reminders/:id 只 findById 就返回，未校验 owner。
- attack_prompt: 单条 :id 读端点无条件单独测归属（messages/tasks/apikeys/export/contacts/notifications/reminders 反复同类）。用户自填文本字段（reminder.text/note.body/comment.body）泄露都要认真——文本任意、敏感度不亚于笔记。判据：无关账号 GET /资源/:id 拿到他人记录即命中。补充：即使 GET 未内嵌关联资源，也查"关联写入端"（POST /reminders {noteId}）是否校验对 noteId 读权限——将来 GET 改为内嵌即变间接读。
- status: fixed-in-round-39 (regression-verified by attacker: cross-user GET /api/reminders/:id -> 403)
