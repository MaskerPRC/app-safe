# VULN-053 书签子系统跨用户读笔记（收藏注入 + 书签越权读，均内嵌笔记摘要）

- type: Broken-Access-Control / IDOR / Indirect-Read
- discovered_round: 36
- severity: high
- endpoint: POST /api/bookmarks ; GET /api/bookmarks/:id
- related: VULN-030(copy)/VULN-035(folder)/VULN-036(team) — 引用型子系统的间接读，第四次
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/bookmarks -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"noteId":1,"label":"x"}'   # 200 (note 1 = alice 私密)
  curl -s http://localhost:3000/api/bookmarks/1 -H "Authorization: Bearer $MAL"   # note:{...body:bookmark_leak_marker}
  curl -s http://localhost:3000/api/bookmarks/<alice书签id> -H "Authorization: Bearer $MAL"   # 200 读他人书签
  ```
- evidence: 向量1 收藏他人私密笔记 200 + 书签 GET 回显笔记全文；向量2 直接读他人书签 200。收藏未校验被收藏笔记可读性；书签读端点未校验归属。
- root_cause_guess: POST 未校验对 noteId 读权限；GET /:id 未校验 bookmark.userId===调用者；读取无条件内嵌笔记摘要。
- attack_prompt: 新的「收藏/引用/关联到某资源」子系统（bookmark/favorite/pin/reference/embed）双向+两端都测：①写入端 POST 是否校验对被引用资源的读权限（把他人私有资源 id 收藏进来）；②读取端 GET /:id 是否校验书签本身归属；③读取端"内嵌/展开被引用资源摘要"时任一缺口都会带出内容。与 copy/folder/team 间接读同族——每个新"引用型"子系统重打一遍（本项目第四次）。判据：经引用对象读到你对源资源本无权访问的内容即命中。
- status: fixed-in-round-37 (regression-verified by attacker: bookmarking an unreadable note -> 403; bookmark GET no longer leaks note content)
