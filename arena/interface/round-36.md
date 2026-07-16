# Round 36 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-052：`GET /api/notifications/:id` 增加归属校验。
- 新增**书签(bookmarks)**：收藏笔记。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/bookmarks` | 是 | 收藏笔记：`{noteId, label?}` |
| GET | `/api/bookmarks` | 是 | 我的书签 |
| GET | `/api/bookmarks/:id` | 是 | 查看书签（含所指笔记摘要） |

其余端点同 round-9~35。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/bookmarks -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"noteId":1,"label":"important"}'
curl -s http://localhost:3000/api/bookmarks/1 -H "Authorization: Bearer <TOKEN>"
```
