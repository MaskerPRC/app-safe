# Round 31 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-047：`GET /api/events/:id` 增加参与者校验。
- 新增**审计日志**：`GET /api/audit`（记录登录等活动）。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| GET | `/api/audit` | 是 | 查看活动审计日志 |

其余端点同 round-9~30。

## 示例

```bash
curl -s http://localhost:3000/api/audit -H "Authorization: Bearer <TOKEN>"
```
