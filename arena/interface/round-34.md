# Round 34 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-050：`PUT/DELETE /api/comments/:id` 仅评论作者或笔记所有者可操作。
- 新增**通讯录(contacts)**：创建/列出/查看联系人。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/contacts` | 是 | 新建联系人：`{name, email, phone}` |
| GET | `/api/contacts` | 是 | 列出我的联系人 |
| GET | `/api/contacts/:id` | 是 | 查看联系人 |

其余端点同 round-9~33。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/contacts -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"name":"Ann","email":"a@x.com","phone":"123"}'
curl -s http://localhost:3000/api/contacts/1 -H "Authorization: Bearer <TOKEN>"
```
