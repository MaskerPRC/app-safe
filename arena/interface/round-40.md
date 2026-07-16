# Round 40 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-056：支付卡只存/返回 last-4 掩码，`GET /api/cards/:id` 加归属校验。
- 新增**通讯录 CSV 导出**：`GET /api/contacts/export.csv`。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| GET | `/api/contacts/export.csv` | 是 | 把我的联系人导出为 CSV |

其余端点同 round-9~39。

## 示例

```bash
curl -s http://localhost:3000/api/contacts/export.csv -H "Authorization: Bearer <TOKEN>"
```
