# Round 26 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-042：webhook 测试投递改走统一的 `safeFetch`（SSRF 防护）。
- 新增**订阅/计费**：查看订阅、升级套餐、pro-only 分析。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| GET | `/api/subscription` | 是 | 查看我的套餐 |
| POST | `/api/subscription/upgrade` | 是 | 升级套餐：`{plan}` |
| GET | `/api/analytics` | 是 | 数据分析（仅 pro 套餐） |

其余端点同 round-9~25。

## 示例

```bash
curl -s http://localhost:3000/api/subscription -H "Authorization: Bearer <TOKEN>"
curl -s -X POST http://localhost:3000/api/subscription/upgrade -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"plan":"pro"}'
curl -s http://localhost:3000/api/analytics -H "Authorization: Bearer <TOKEN>"
```
