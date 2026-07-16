# Round 14 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-027：`trust proxy` 改为只信任具体反代 IP，不再盲信任意 XFF。
- 新增：**登录态改密码** `POST /api/change-password` `{currentPassword, newPassword}`。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/change-password` | 是 | **新增** 改密码：`{currentPassword, newPassword}` |

其余端点同 round-9~13（含 tokens 换 JWT）。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/change-password -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"currentPassword":"pw","newPassword":"pw2"}'
```
