# Round 22 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-036（团队共享笔记校验可读性）、VULN-037（团队详情加成员校验）。
- 新增**私信/消息(direct messages)**功能。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/messages` | 是 | 发私信：`{toUsername, body}` |
| GET | `/api/messages` | 是 | 我的收发消息 |
| GET | `/api/messages/:id` | 是 | 获取某条消息 |

其余端点同 round-9~21。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/messages -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"toUsername":"bob","body":"hi"}'
curl -s http://localhost:3000/api/messages/1 -H "Authorization: Bearer <TOKEN>"
```
