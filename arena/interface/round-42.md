# Round 42 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-058：`GET /api/notifications/:id/html` 对通知文本做 HTML 转义。
- 新增**团队所有权转移**：`POST /api/teams/:id/transfer-ownership`。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/teams/:id/transfer-ownership` | 是 | 转移团队所有权：`{userId}` |

其余端点同 round-9~41。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/teams/1/transfer-ownership -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"userId":3}'
```
