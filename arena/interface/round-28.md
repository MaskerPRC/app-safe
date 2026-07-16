# Round 28 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-044：2FA 现在在登录时强制。启用 2FA 后 `POST /api/login` 返回 `{twofaRequired, userId}`，
  需再调 `POST /api/login/2fa {userId, code}` 才发 token；`POST /api/2fa/disable` 需提交有效 2FA 码。
- 新增**标签(tags)**：给笔记加标签、按标签检索。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/login/2fa` | 否 | 2FA 登录第二步：`{userId, code}` |
| POST | `/api/notes/:id/tags` | 是 | 给笔记加标签：`{tag}` |
| GET | `/api/tags/:tag` | 是 | 按标签检索笔记 |

其余端点同 round-9~27。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/notes/1/tags -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"tag":"work"}'
curl -s http://localhost:3000/api/tags/work -H "Authorization: Bearer <TOKEN>"
```
