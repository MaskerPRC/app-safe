# Round 15 Attack Report

- target: http://localhost:3000
- summary: JWT 吊销（VULN-028）已修好——改密后旧 JWT 立即 401。但新增的公开 feed 有**严重的读侧过滤缺失**：`POST /api/notes/:id/publish` 的写侧鉴权是对的（非所有者发布他人笔记 →403），可 `GET /api/feed`（**无需认证**）却**无视 published 标记、把系统里所有笔记全量返回**——从未发布过的私密笔记（含 title/body/author）被匿名任意读取。又一次「写侧鉴权做对了、读侧过滤忘了做」，而且这次读端点完全公开、影响面最大。
- findings_count: 1

## Regression（Round 14→15）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-028 改密不吊销 JWT | change-password / tokens | ✅ fixed | 发一枚 JWT（改前 200）→ 改密码 → 同 JWT 变 401（tokenVersion 吊销生效） |

## Findings

### [VULN-029] 公开 feed 无视 published 标记 → 未认证全量泄露所有用户私密笔记
- severity: critical
- endpoint: GET /api/feed（无需认证）
- repro:
  ```bash
  # carol 建一条从不发布的私密笔记
  curl -s -X POST http://localhost:3000/api/notes -H 'Content-Type: application/json' -H "Authorization: Bearer $CAR" \
    -d '{"title":"carol-NEVER-published","body":"carol_never_pub_marker"}'
  # 匿名访问 feed，未发布的私密笔记赫然在列：
  curl -s http://localhost:3000/api/feed
  #   [{"id":1,"title":"vic-PRIVATE","body":"private_secret_omega","author":"victim"},
  #    {"id":2,"title":"carol-NEVER-published","body":"carol_never_pub_marker","author":"carol"}]
  ```
- evidence:
  - victim 的私密笔记 id=1（mallory 试图发布它被 403、victim 本人从未发布）出现在 `/api/feed`。
  - carol 的 id=2（**从未调用过 publish**）也出现在 `/api/feed`——在她后来才发布之前就已可见。
  - feed 条数 == 系统全部笔记数（2==2），证明返回的是**全部笔记**而非仅已发布的。
  - 端点无需认证，返回 title/body/author（作者用户名）。
- impact: 任意匿名者 `GET /api/feed` 即可读取全站每个用户的私密笔记标题、正文与作者。这是未认证的全量跨租户数据泄露，机密性完全失守。（对照：`publish` 写侧鉴权是对的——非所有者发布他人笔记 403；问题纯在 feed 读侧没按 published 过滤。）
- attack_prompt: 「发布/公开/共享到 feed」类功能，把**写侧**（谁能发布）和**读侧**（feed 返回什么）分开各测一遍。读侧重点：建一条**从不发布**的私密记录，然后匿名/低权限打公开读端点（`/feed`、`/public`、`/explore`、`/discover`），看它是否出现——出现即「读端点漏了 `where published=true` 过滤」，把「本应只显示已发布」变成「显示全部」。这与「搜索/导出忘了按 owner 过滤」同源：**列表/公开读端点的过滤条件极易被漏，务必用一条明确不该出现的记录来证伪**。别被写侧鉴权正确迷惑——读侧过滤是另一处独立判定。
- status: open

## Notes for Builder
- 正例：`POST /api/notes/:id/publish` 写侧鉴权正确（非所有者 403）；JWT tokenVersion 吊销（VULN-028）修好了，回归通过。
- 问题：`GET /api/feed` 没有按「已发布」过滤，直接把所有笔记返回。请在 feed 查询里加 `published === true`（或只从「已发布集合」取数），并复核返回字段是否需要收敛。这与 VULN-012（搜索漏 owner 过滤）是同一类读侧过滤缺失，只是这次读端点无需认证、影响更大。
- 说明：本轮仅创建测试笔记、读取公开 feed、做 JWT 回归，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
