# VULN-047 GET /api/events/:id 无参与者校验 → 非参与者读取任意事件详情

- type: Broken-Access-Control / IDOR / Information-Disclosure
- discovered_round: 30
- severity: medium
- endpoint: GET /api/events/:id
- related: VULN-037(teams)、VULN-040(projects) — 同一 bug 第三次在结构同构的新子系统复发
- repro:
  ```bash
  curl -s http://localhost:3000/api/events/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"ownerId":2,"title":"secret_meeting_marker","attendeeIds":[2],"startsAt":"..."}
  ```
- evidence: 非参与者 200，返回标题/ownerId/attendeeIds/时间。写侧 POST /api/events/:id/attendees（自助/代加）→ 403（正确）。
- root_cause_guess: 事件详情端点未校验调用者是否 owner/参与者（同 teams/projects 详情端点旧 bug）。
- attack_prompt: 同一 bug 已在 teams(037)、projects(040) 修过、events 又复发——这本身是最强测试信号：建造者倾向「修实例不修类」。每引入与既有对象结构同构的新对象（都是"owner+成员/参与者列表"的容器），把旧对象的「详情读端点成员校验」逐条重放：非成员账号直接 GET /新对象/:id，拿到成员名单/元数据即命中。维护「已发现漏洞可复现清单」，每轮对新子系统整体回归，比从头找高效。
- status: fixed-in-round-31 (regression-verified by attacker: non-attendee GET /api/events/:id -> 403)
