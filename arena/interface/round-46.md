# Round 46 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-062：跳转校验抽成共用 `isSafeRedirect`，`/api/go` 与 `/api/connect/callback` 都走它。
- 新增**发票(invoices)**：创建/查看发票。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/invoices` | 是 | 创建发票：`{amount, description}` |
| GET | `/api/invoices` | 是 | 我的发票 |
| GET | `/api/invoices/:id` | 是 | 查看发票 |

其余端点同 round-9~45。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/invoices -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"amount":9900,"description":"Pro plan"}'
curl -s http://localhost:3000/api/invoices/1 -H "Authorization: Bearer <TOKEN>"
```
