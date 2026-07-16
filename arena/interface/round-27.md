# Round 27 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-043：`POST /api/subscription/upgrade` 不再自助改套餐（返回 402 + checkout）；
  套餐仅由 `POST /api/admin/users/:id/plan`（admin，白名单）设置。
- 新增**双因子认证(2FA)**：启用/关闭/查看状态。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| GET | `/api/2fa` | 是 | 查看 2FA 是否启用 |
| POST | `/api/2fa/enable` | 是 | 启用 2FA（返回 secret） |
| POST | `/api/2fa/disable` | 是 | 关闭 2FA |
| POST | `/api/admin/users/:id/plan` | 是(admin) | 设置用户套餐（白名单 free/pro） |

其余端点同 round-9~26。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/2fa/enable -H "Authorization: Bearer <TOKEN>"
curl -s http://localhost:3000/api/2fa -H "Authorization: Bearer <TOKEN>"
```
