# Round 25 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-041：`GET/DELETE /api/apikeys/:id` 加归属校验；列表/详情只返回掩码密钥
  （完整值仅创建时返回一次）。
- 新增**Webhooks**：注册回调 URL，并可发送测试投递。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/webhooks` | 是 | 注册 webhook：`{url, event?}` |
| GET | `/api/webhooks` | 是 | 列出我的 webhook |
| POST | `/api/webhooks/:id/test` | 是 | 向该 webhook 的 URL 发送测试请求 |

其余端点同 round-9~24。

## 示例

```bash
WID=$(curl -s -X POST http://localhost:3000/api/webhooks -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"url":"https://example.com/hook"}')
curl -s -X POST http://localhost:3000/api/webhooks/1/test -H "Authorization: Bearer <TOKEN>"
```
