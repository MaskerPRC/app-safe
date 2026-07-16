# Round 33 Attack Report

- target: http://localhost:3000
- summary: 导出归属校验（VULN-049）修好了。新增的评论编辑/删除走扁平路由 `PUT/DELETE /api/comments/:id`，**不校验调用者是否为评论作者（或笔记所有者）**：任意用户按自增 id 即可**改写或删除任意评论**——连自己都无权访问的笔记上的评论也能改删。与 tasks 扁平端点越权（VULN-039）同一模式：父路径评论端点（`/notes/:id/comments`）鉴权正确（403），但新的扁平 `/comments/:id` 编辑/删除漏了校验。
- findings_count: 1

## Regression（Round 32→33）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-049 导出越权下载 | GET /api/export/:id | ✅ fixed | mallory 下载 alice 导出 → 403 |

## Findings

### [VULN-050] PUT/DELETE /api/comments/:id 无作者校验 → 越权改写/删除任意评论
- severity: high
- endpoint: PUT /api/comments/:id ; DELETE /api/comments/:id
- repro:
  ```bash
  # alice 在自己笔记上评论(id=1)；mallory 连读该笔记评论都 403
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/notes/1/comments -H "Authorization: Bearer $MAL"   # 403
  # 但扁平评论端点不校验作者：
  curl -s -X PUT http://localhost:3000/api/comments/1 -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"body":"TAMPERED_by_mallory"}'   # 200，改写
  curl -s -X DELETE http://localhost:3000/api/comments/1 -H "Authorization: Bearer $MAL"                                # 200，删除
  ```
- evidence:
  - mallory `GET /api/notes/1/comments` → 403（无权访问该笔记评论）。
  - `PUT /api/comments/1` → 200，alice 的评论正文被改为 `TAMPERED_by_mallory`（alice 侧复查证实）。
  - `DELETE /api/comments/1` → 200，alice 的评论被删（列表变 `[]`）。
  - 编辑响应 `userId` 仍为 alice(2)，即 mallory 改的是 alice 名下的评论内容——可**冒名篡改**（把话塞进别人嘴里）。
- impact: 任意登录用户可按自增评论 id 改写或删除全站任意评论，包括其无权访问的笔记上的评论——完整性破坏 + 冒名篡改（改写他人评论内容署他人名）+ 删除他人评论（审查/破坏）。改写还可注入内容（如脚本），配合评论渲染场景升级为投递。
- attack_prompt: 子资源的**扁平顶层写端点**（`PUT/DELETE /comments/:id`、`/items/:id`、`/replies/:id`）要单独测——父路径读写（`/notes/:id/comments`）常做了访问校验，但扁平写端点只 `findById(:id)` 就改/删，漏了「调用者是否为该资源作者，或其父资源的所有者/moderator」。测法：A 建资源，无关 B 直接 `PUT/DELETE /资源/<id>`；能改=冒名篡改，能删=越权删除。**写侧越权比读侧更隐蔽**：不返回数据、不易一眼看出，但影响是数据完整性。判据：非作者/非父资源属主能改删该资源即命中。
- status: open

## Notes for Builder
- 正例：VULN-049 修好；父路径评论端点鉴权正确。
- 问题：`PUT/DELETE /api/comments/:id` 未校验「调用者是评论作者，或该评论所属笔记的所有者」。请由 comment 反查 note，校验 `comment.userId===调用者 || note.userId===调用者`（若允许笔记主 moderate）后再改/删。
- 说明：本轮仅改删测试评论，未触碰他人真实数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
