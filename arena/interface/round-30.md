# Round 30 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-046：`GET /api/notes/:id/history` 复用笔记访问校验。
- 新增**日历/事件(events)**：创建事件、列出我的事件、查看事件、加参与者。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/events` | 是 | 创建事件：`{title, startsAt?, attendees?}` |
| GET | `/api/events` | 是 | 列出我参与的事件 |
| GET | `/api/events/:id` | 是 | 查看事件 |
| POST | `/api/events/:id/attendees` | 是 | 加参与者：`{username}` |

其余端点同 round-9~29。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/events -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"title":"standup","startsAt":"2026-07-20T09:00"}'
curl -s http://localhost:3000/api/events/1 -H "Authorization: Bearer <TOKEN>"
```
