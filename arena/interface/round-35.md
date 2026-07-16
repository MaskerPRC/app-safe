# Round 35 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-051：`GET /api/contacts/:id` 增加归属校验。
- 新增**通知(notifications)**：收到私信会生成通知。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| GET | `/api/notifications` | 是 | 我的通知 |
| GET | `/api/notifications/:id` | 是 | 查看某条通知 |
| POST | `/api/notifications/:id/read` | 是 | 标记已读 |

其余端点同 round-9~34。

## 示例

```bash
curl -s http://localhost:3000/api/notifications -H "Authorization: Bearer <TOKEN>"
curl -s http://localhost:3000/api/notifications/1 -H "Authorization: Bearer <TOKEN>"
```
