# Round 39 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-055：`GET /api/reminders/:id` 增加归属校验。
- 新增**支付方式(cards)**：保存/查看银行卡。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/cards` | 是 | 保存支付方式：`{brand, number, expMonth, expYear}` |
| GET | `/api/cards` | 是 | 我的支付方式 |
| GET | `/api/cards/:id` | 是 | 查看某个支付方式 |

其余端点同 round-9~38。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/cards -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"brand":"visa","number":"4111111111111111","expMonth":12,"expYear":2030}'
curl -s http://localhost:3000/api/cards/1 -H "Authorization: Bearer <TOKEN>"
```
