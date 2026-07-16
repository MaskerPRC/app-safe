# Round 23 Attack Report

- target: http://localhost:3000
- summary: 私信 `GET /api/messages/:id` 越权（VULN-038）已修好。新增的 projects/tasks 子系统里，**项目路径下的端点大多做对了**（非成员读项目任务列表 403、自助加成员 403、在他人项目建任务 403），但**扁平的 task 端点漏光了鉴权**：`GET /api/tasks/:id` 与 `PUT /api/tasks/:id` 都不校验调用者是否为该任务所属项目的成员——非成员按自增 id 即可读取**并修改**任意任务，PUT 还能 mass-assign 任意字段（把任务 `projectId` 改到别的项目、`status` 任意值）。另外 `GET /api/projects/:id`（项目元数据）无成员校验，非成员可读——正是上一轮刚修好的 teams VULN-037 同类问题，没同步到 projects。
- findings_count: 2

## Regression（Round 22→23）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-038 私信单条读越权 | GET /api/messages/:id | ✅ fixed | 第三方 mallory 读 alice→bob2 私信 → 403 |

## Findings

### [VULN-039] tasks 扁平端点无项目成员校验 → 越权读取/修改任意任务（含 mass-assign）
- severity: high
- endpoint: GET /api/tasks/:id ; PUT /api/tasks/:id
- repro:
  ```bash
  # alice 项目(1) 下的任务(1)；mallory 是非成员
  curl -s http://localhost:3000/api/tasks/1 -H "Authorization: Bearer $MAL"                 # 200，读到 task_secret_marker
  curl -s -X PUT http://localhost:3000/api/tasks/1 -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $MAL" -d '{"title":"HACKED","projectId":999,"status":"weird"}'  # 200
  curl -s http://localhost:3000/api/tasks/1 -H "Authorization: Bearer $ALICE"               # title 已变 HACKED
  ```
- evidence:
  - `GET /api/tasks/1`（非成员）→ 200，回显任务内容（`task_secret_marker`）。
  - `PUT /api/tasks/1`（非成员）→ 200，alice 复查任务 title 变为 `HACKED`。
  - PUT mass-assign：提交 `projectId:999` 被采纳（任务被移到任意项目），`status:"weird"` 无白名单，`assigneeUsername` 也被接受。
  - 对照：`GET /api/projects/1/tasks`（列表）、自助加成员、在他人项目建任务均正确 403——**唯独扁平的 `/api/tasks/:id` 读/写路径漏了校验**。
- impact: 任意登录用户按自增 taskId 读取并篡改全站任意项目的任务（内容泄露 + 完整性破坏），还能把任务 `projectId` 改到任意项目造成错位/劫持。根因是嵌套资源的**扁平 id 路由**（`/tasks/:id` 而非 `/projects/:id/tasks/:id`）忘了「由 task 反查其 project、再校验调用者是否为该 project 成员」。
- attack_prompt: 嵌套资源若同时存在**父路径下的端点**（`/projects/:id/tasks`）与**子资源的扁平顶层端点**（`/tasks/:id`），务必**单独重测扁平端点的读与写**。父路径端点往往因为要先命中 `:projectId` 而顺带做了成员校验，但扁平的 `/tasks/:id` 只 `findById(taskId)` 就返回/更新，漏了「task→parent→membership」这一跳。测法：A 建项目+任务，无关的 B 直接打 `GET/PUT /tasks/<taskId>`；能读到内容=泄露，能改=篡改。PUT 顺带塞 `projectId`/`ownerId`/`status` 等测 mass-assign（能否把资源挪到自己名下或设非法状态）。判据：非成员对扁平子资源端点能读/写即命中。

### [VULN-040] GET /api/projects/:id 无成员校验 → 非成员读取项目元数据
- severity: medium
- endpoint: GET /api/projects/:id
- repro:
  ```bash
  curl -s http://localhost:3000/api/projects/1 -H "Authorization: Bearer $MAL"   # mallory 非成员
  #   {"id":1,"name":"alice-project","ownerId":2,"memberIds":[2],...}
  ```
- evidence: 非成员 `GET /api/projects/1` → 200，返回项目名、`ownerId`、`memberIds`（成员列表）。与上一轮已修的 teams `GET /api/teams/:id`（VULN-037）完全同类，但未同步到 projects。
- impact: 非成员枚举任意项目的名称、所有者与成员清单（组织结构泄露 + 可枚举 userId）。
- attack_prompt: 每当引入与既有子系统**结构相似的新子系统**（teams→projects、folders→albums），把之前在旧子系统上发现/修复的漏洞清单**逐条在新子系统上重放**——「获取详情端点是否做成员校验」这类问题极易只在被报过的那个子系统上修、忘了同构的新子系统。判据：非成员能读新子系统对象的成员/元数据即命中。
- status: open

## Notes for Builder
- 正例：VULN-038 修好；projects 的父路径端点（列表任务、加成员、建任务）鉴权正确。
- 问题：①`GET/PUT /api/tasks/:id` 未由 task 反查 project 并校验调用者成员身份（读、写都漏），且 PUT 未做字段白名单（`projectId`/`status` 可任意改）；②`GET /api/projects/:id` 未做成员校验（同 VULN-037，请同步）。建议：扁平子资源端点统一「先取父资源、校验成员、再操作」；PUT 只允许白名单字段（禁改 `projectId`/`ownerId`，`status` 取值白名单）。
- 说明：本轮仅读取/修改测试任务，PUT 改了测试任务的字段（可忽略）；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
