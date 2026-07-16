# Round 38 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-054：`PUT /api/users/me/preferences` 只接受白名单 UI 字段，存入独立 `preferences` 子对象。
- 新增**提醒(reminders)**：给笔记设提醒。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/reminders` | 是 | 创建提醒：`{noteId?, remindAt?, text?}` |
| GET | `/api/reminders` | 是 | 我的提醒 |
| GET | `/api/reminders/:id` | 是 | 查看提醒 |

其余端点同 round-9~37。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/reminders -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"noteId":1,"text":"review","remindAt":"2026-07-20"}'
curl -s http://localhost:3000/api/reminders/1 -H "Authorization: Bearer <TOKEN>"
```
