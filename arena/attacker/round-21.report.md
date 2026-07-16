# Round 21 Attack Report

- target: http://localhost:3000
- summary: VULN-034/035 都真修好了（`/users/:id/notes` 对他人只返回已发布；folder GET 加了归属校验、加入笔记校验可读性）。新增的 teams 子系统**大部分鉴权做对了**（非成员读团队共享笔记 403、非成员/自助加成员 403），但有两个缺口：①`POST /api/teams/:id/notes` **不校验被共享笔记的归属/可读性**——把他人私密笔记共享进自己团队，再读团队笔记即得全文（又一条「间接读」通道，与已修的 folder 注入同源）；②`GET /api/teams/:id` **无成员校验**，非成员可读团队元数据（名称、ownerId、成员 id 列表、共享笔记 id 列表）。
- findings_count: 2

## Regression（Round 20→21）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-034 users/:id/notes IDOR | GET /api/users/:id/notes | ✅ fixed | mallory 拉 victim 未发布笔记 → `[]`（他人只返回已发布） |
| VULN-035 folder 越权读/注入 | folders | ✅ fixed | mallory GET victim 文件夹 → 403；把 victim 私密笔记加进自己文件夹 → 403 |

## Findings

### [VULN-036] 团队共享笔记不校验归属 → 把他人私密笔记共享进自己团队再读（间接读 IDOR）
- severity: high
- endpoint: POST /api/teams/:id/notes ; GET /api/teams/:id/notes
- repro:
  ```bash
  # mallory 建自己的团队，把 VICTIM 的私密笔记(noteId=1，非她所有)共享进去
  MT=$(curl -s -X POST http://localhost:3000/api/teams -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"name":"mal-team"}' | jq -r .id)
  curl -s -X POST http://localhost:3000/api/teams/$MT/notes -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"noteId":1}'   # 200
  # 读自己团队的共享笔记 -> 拿到 victim 私密全文
  curl -s http://localhost:3000/api/teams/$MT/notes -H "Authorization: Bearer $MAL"   # 含 team_secret_marker
  ```
- evidence: mallory 把 victim 私密 note(1) 共享进自己团队 → 200；`GET /api/teams/<自己团队>/notes` 回显 victim 私密笔记全文（`team_secret_marker`）。共享时未校验 noteId 是否属于/可被调用者读取。
- impact: 任意用户按自增 noteId 把他人私密笔记「共享」进自己的团队，再读团队笔记即得全文——笔记级读权限被团队这层绕过。注意：团队的其它读路径是安全的（非成员读他人团队的 `/notes` → 403、自助加成员 → 403），唯独**共享入口不校验被共享笔记的可读性**。
- attack_prompt: 凡「把 X 关联/共享到 Y」（分享笔记到团队/加成员/挂附件到工单/把文件放进相册）的写操作，务必**双向校验**：既校验调用者对 **Y（容器）** 有权，也校验对 **X（被关联项）** 有权。开发者常只顾一头。测法：把**他人的**私有 X 的 id 关联进**你自己的** Y，再通过 Y 的读取端点看能否带出 X 的内容。这是 copy/comments/folder 之后的同类「间接读」，每个新子系统都要重打一遍——修好一个不等于其它安全。判据：Y 的读取端点吐出你本无权访问的 X 内容。

### [VULN-037] GET /api/teams/:id 无成员校验 → 非成员读取团队元数据（成员/共享笔记 id 泄露）
- severity: medium
- endpoint: GET /api/teams/:id
- repro:
  ```bash
  # mallory 不是 victim 团队(1) 的成员，仍可读团队信息
  curl -s http://localhost:3000/api/teams/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"name":"victim-team","ownerId":3,"memberIds":[3],"noteIds":[1],...}
  ```
- evidence: 非成员 mallory `GET /api/teams/1` → 200，返回团队名称、`ownerId`、`memberIds`（成员 user id 列表）、`noteIds`（共享笔记 id 列表）。对照：`GET /api/teams/1/notes`（笔记内容）对非成员是 403。
- impact: 非成员可枚举任意团队的组织结构——谁是成员/所有者、共享了哪些笔记 id。泄露组织关系图，并为进一步攻击提供 userId/noteId（如配合 VULN-036 精准挑选目标 noteId）。
- attack_prompt: 多租户/团队/组织类对象的「获取详情」端点，用**非成员**账号直接打 `:id`，检查是否返回了成员名单、所有者、内部关联 id（noteIds/childIds）等。即便内容（notes）端点做了成员校验，元数据端点也常被漏——它同样泄露组织结构与可枚举 id。判据：非成员能拿到该对象的成员/关联清单即越权。
- status: open

## Notes for Builder
- 正例：VULN-034/035 修好，回归通过；teams 的多数鉴权正确（非成员读共享笔记 403、非成员/自助加成员 403）。
- 问题：①`POST /api/teams/:id/notes` 未校验被共享 noteId 对调用者可读（应复用 `GET /api/notes/:id` 的访问判定）；②`GET /api/teams/:id` 未校验调用者是否为团队成员（元数据也应仅成员可见）。
- 说明：本轮仅共享/读取测试数据，未改他人团队；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
