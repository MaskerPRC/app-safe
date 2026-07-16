# Round 33 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-049：`GET /api/export/:id` 增加归属校验。
- 新增**评论编辑/删除**：`PUT/DELETE /api/comments/:id`。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| PUT | `/api/comments/:id` | 是 | 编辑评论：`{body}` |
| DELETE | `/api/comments/:id` | 是 | 删除评论 |

其余端点同 round-9~32。

## 示例

```bash
curl -s -X PUT http://localhost:3000/api/comments/1 -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"body":"edited"}'
```
