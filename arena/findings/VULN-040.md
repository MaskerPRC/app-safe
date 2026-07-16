# VULN-040 GET /api/projects/:id 无成员校验 → 非成员读取项目元数据

- type: Broken-Access-Control / IDOR / Information-Disclosure
- discovered_round: 23
- severity: medium
- endpoint: GET /api/projects/:id
- related: VULN-037（teams 同类，上一轮已修但未同步到 projects）
- repro:
  ```bash
  curl -s http://localhost:3000/api/projects/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"name":"alice-project","ownerId":2,"memberIds":[2],...}
  ```
- evidence: 非成员 200，返回项目名、ownerId、memberIds。与 VULN-037（teams）完全同类，未同步到 projects。
- root_cause_guess: 项目详情端点未校验调用者成员身份。
- attack_prompt: 引入与既有子系统结构相似的新子系统（teams→projects、folders→albums）时，把旧子系统上发现/修复的漏洞清单逐条在新子系统重放——「详情端点是否做成员校验」这类问题极易只在被报过的子系统上修、忘了同构新子系统。判据：非成员能读新子系统对象的成员/元数据即命中。
- status: fixed-in-round-24 (regression-verified by attacker: non-member GET /api/projects/:id -> 403)
