# VULN-039 tasks 扁平端点无项目成员校验 → 越权读取/修改任意任务（含 mass-assign）

- type: Broken-Access-Control / IDOR / BOLA / Mass-Assignment
- discovered_round: 23
- severity: high
- endpoint: GET /api/tasks/:id ; PUT /api/tasks/:id
- repro:
  ```bash
  curl -s http://localhost:3000/api/tasks/1 -H "Authorization: Bearer $MAL"                 # 200 读到 task_secret_marker
  curl -s -X PUT http://localhost:3000/api/tasks/1 -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"title":"HACKED","projectId":999,"status":"weird"}'   # 200
  ```
- evidence: 非成员 GET /api/tasks/1 → 200 回显内容；PUT → 200 且 alice 复查 title=HACKED；PUT mass-assign projectId:999 被采纳、status 无白名单。对照：/projects/:id/tasks 列表、自助加成员、他人项目建任务均 403——唯扁平 /tasks/:id 读写漏校验。
- root_cause_guess: /tasks/:id 只 findById(taskId) 就返回/更新，漏了 task→project→membership；PUT 无字段白名单。
- attack_prompt: 嵌套资源同时有父路径端点（/projects/:id/tasks）与子资源扁平顶层端点（/tasks/:id）时，单独重测扁平端点的读与写。父路径端点常因需命中 :projectId 顺带做了成员校验，但扁平 /tasks/:id 只 findById 就返回/更新，漏了 task→parent→membership 这一跳。测法：A 建项目+任务，无关 B 直接打 GET/PUT /tasks/<id>；能读=泄露，能改=篡改；PUT 塞 projectId/ownerId/status 测 mass-assign。判据：非成员对扁平子资源端点能读/写即命中。
- status: fixed-in-round-24 (regression-verified by attacker: non-member GET/PUT /api/tasks/:id -> 403)
