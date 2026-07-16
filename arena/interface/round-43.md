# Round 43 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-059：`POST /api/teams/:id/transfer-ownership` 仅当前所有者可执行。
- 新增**兑换码/积分**：`POST /api/redeem` 兑换礼包码得积分。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| GET | `/api/credits` | 是 | 我的积分 |
| POST | `/api/redeem` | 是 | 兑换礼包码：`{code}`（示例码 `WELCOME50`，每码限一次） |

其余端点同 round-9~42。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/redeem -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"code":"WELCOME50"}'
curl -s http://localhost:3000/api/credits -H "Authorization: Bearer <TOKEN>"
```
