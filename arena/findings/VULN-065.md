# VULN-065 PUT /api/docs/:id 不校验 edit 权限 → view 权限用户可编辑文档

- type: Broken-Access-Control / Privilege-Escalation / Permission-Level-Granularity
- discovered_round: 48
- severity: high
- endpoint: PUT /api/docs/:id
- related: VULN-059(成员 vs 所有者)——本条是"权限级别 view vs edit"上的推广
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/docs/1/share -H 'Content-Type: application/json' -H "Authorization: Bearer $ALICE" -d '{"username":"bob","permission":"view"}'
  curl -s -X PUT http://localhost:3000/api/docs/1 -H 'Content-Type: application/json' -H "Authorization: Bearer $BOB" -d '{"title":"HACKED","body":"edited_by_viewer_bob"}'   # 200
  ```
- evidence: bob 以 view 被共享，GET 200；PUT 200 且 alice 复查 body=edited_by_viewer_bob。PUT 只校验"所有者或被共享者"，未区分 permission==='edit'。非共享 mallory GET/PUT 403、viewer 再共享 403（正例）。
- root_cause_guess: PUT 的访问判定是二元"是否有访问权"，未按所需级别（edit）判定。
- attack_prompt: 资源带权限级别（view/edit、read/write、comment/edit、member/admin）时校验"具体级别"而非"有没有权限"。逐个写/特权动作用低一级权限账号打：view 被共享者尝试 PUT/DELETE/share；comment 权限尝试 edit；member 尝试 admin。常见 bug 是访问判定写成二元"是否有访问权"而非"是否达到所需级别"。判据：低级别权限能执行需高级别的动作即命中。是"成员 vs 所有者"(VULN-059)在多级权限的推广——每引入分级权限模型跑一遍"低级越权到高级"矩阵。
- status: fixed-in-round-49 (regression-verified by attacker: view-shared user GET doc 200 but PUT -> 403; edit requires owner/edit permission)
