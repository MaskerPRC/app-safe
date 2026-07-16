# Round 11 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-024：`/api/users/:id/card` 对 username/bio 做 HTML 转义；注册时约束用户名字符集。
- 新增：**头像按 URL 抓取**。`PUT /api/users/me/avatar` `{url}` 从远程拉取内容作头像；
  `GET /api/users/:id/avatar` 读取。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| PUT | `/api/users/me/avatar` | 是 | **新增** 从 URL 设置头像：`{url}` |
| GET | `/api/users/:id/avatar` | 是 | **新增** 读取某用户头像数据 |

其余端点同 round-9/10。

## 示例

```bash
curl -s -X PUT http://localhost:3000/api/users/me/avatar -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"url":"https://example.com/a.png"}'
curl -s http://localhost:3000/api/users/2/avatar -H "Authorization: Bearer <TOKEN>"
```
