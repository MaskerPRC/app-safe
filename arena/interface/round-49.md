# Round 49 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-065：`PUT /api/docs/:id` 需 owner 或 edit 权限（view 只读）。
- 新增**草稿(drafts)**：保存/查看草稿。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/drafts` | 是 | 保存草稿：`{content}` |
| GET | `/api/drafts` | 是 | 我的草稿 |
| GET | `/api/drafts/:id` | 是 | 查看草稿 |

其余端点同 round-9~48。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/drafts -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"content":"draft text"}'
curl -s http://localhost:3000/api/drafts/1 -H "Authorization: Bearer <TOKEN>"
```
