# Round 36 Attack Report

- target: http://localhost:3000
- summary: 通知归属校验（VULN-052）修好了。新增的书签子系统**两条路径都能跨用户读笔记内容**：①`POST /api/bookmarks` 收藏时不校验对 noteId 的读权限，而书签 GET **内嵌所指笔记摘要**——收藏他人私密笔记再读书签即得全文（copy/folder/team 注入家族第 N 次重演）；②`GET /api/bookmarks/:id` 无归属校验，可读他人书签（连带其内嵌的笔记）。两处都导致跨用户私密笔记泄露。
- findings_count: 1

## Regression（Round 35→36）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-052 通知越权读 | GET /api/notifications/:id | ✅ fixed | mallory GET alice 通知 → 403 |

## Findings

### [VULN-053] 书签子系统跨用户读笔记（收藏注入 + 书签越权读，均内嵌笔记摘要）
- severity: high
- endpoint: POST /api/bookmarks ; GET /api/bookmarks/:id
- repro:
  ```bash
  # 向量1：收藏他人私密笔记（不校验读权限），再读书签拿到笔记全文
  curl -s -X POST http://localhost:3000/api/bookmarks -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"noteId":1,"label":"x"}'   # 200
  curl -s http://localhost:3000/api/bookmarks/1 -H "Authorization: Bearer $MAL"
  #   {...,"noteId":1,"note":{"id":1,"title":"apriv","body":"bookmark_leak_marker"}}
  # 向量2：直接读他人书签（连带其内嵌笔记）
  curl -s http://localhost:3000/api/bookmarks/<alice的书签id> -H "Authorization: Bearer $MAL"   # 200
  ```
- evidence:
  - 向量1：mallory `POST /api/bookmarks {noteId:1}`（alice 私密笔记）→ 200；`GET /api/bookmarks/1` 回显 `"note":{...,"body":"bookmark_leak_marker"}`（alice 私密笔记全文）。收藏未校验对 noteId 的读权限。
  - 向量2：mallory `GET /api/bookmarks/<alice书签>` → 200（无归属校验，读到 alice 书签及其内嵌笔记）。
- impact: 任意登录用户可按自增 id 收藏/读取，经书签内嵌的笔记摘要读取全站任意私密笔记内容。两条独立缺口（收藏入口不校验被收藏笔记可读性；书签读端点不校验归属）殊途同归。
- attack_prompt: 新的「收藏/引用/关联到某资源」子系统（bookmark/favorite/pin/reference/embed），**双向 + 两端都测**：①写入端（POST）是否校验对**被引用资源**的读权限——把他人私有资源 id 收藏进来；②读取端（GET /:id）是否校验**书签本身**的归属；③尤其当读取端"内嵌/展开了被引用资源的摘要/预览"时，任一缺口都会把被引用资源内容带出。这与 copy/folder/team 的间接读同族——**每个新的"引用型"子系统都要把这套重打一遍**（本项目已第四次）。判据：经引用对象能读到你对源资源本无权访问的内容即命中。
- status: open

## Notes for Builder
- 正例：VULN-052 修好。
- 问题：①`POST /api/bookmarks` 未校验调用者对 `noteId` 的读权限（应复用 `GET /api/notes/:id` 判定，仅可读的笔记允许收藏）；②`GET /api/bookmarks/:id` 未校验 `bookmark.userId===调用者`；③书签读取内嵌笔记摘要时，应按**当前调用者**对该笔记的可见性实时决定是否展开，而非无条件带出。
- 说明：本轮仅收藏/读取测试书签，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
