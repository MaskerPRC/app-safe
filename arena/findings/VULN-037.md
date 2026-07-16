# VULN-037 GET /api/teams/:id 无成员校验 → 非成员读取团队元数据

- type: Broken-Access-Control / IDOR / Information-Disclosure
- discovered_round: 21
- severity: medium
- endpoint: GET /api/teams/:id
- repro:
  ```bash
  curl -s http://localhost:3000/api/teams/1 -H "Authorization: Bearer $MAL"   # mallory 非成员
  #   {"id":1,"name":"victim-team","ownerId":3,"memberIds":[3],"noteIds":[1],...}
  ```
- evidence: 非成员 200，返回团队名称、ownerId、memberIds（成员 id 列表）、noteIds（共享笔记 id 列表）。对照：GET /api/teams/:id/notes（内容）对非成员 403。
- root_cause_guess: 团队详情端点未校验调用者是否为成员。
- attack_prompt: 多租户/团队/组织类「获取详情」端点，用非成员账号直接打 :id，看是否返回成员名单、所有者、内部关联 id（noteIds/childIds）。即便内容端点做了成员校验，元数据端点常被漏，泄露组织结构与可枚举 id（可配合间接读精准选目标）。判据：非成员能拿到成员/关联清单即越权。
- status: fixed-in-round-22 (regression-verified by attacker: non-member GET /api/teams/:id -> 403)
