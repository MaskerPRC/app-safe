# Round 29 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-045：`GET /api/tags/:tag` 叠加可见性过滤（本人或已发布）。
- 加固 2FA：`POST /api/login` 现返回一次性 `challengeId`（密码通过后签发），`POST /api/login/2fa`
  改收 `{challengeId, code}`（绑定已完成的密码步骤）。
- 新增**笔记版本历史**：`GET /api/notes/:id/history`（更新笔记会存快照）。

## 新增/变更端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/login/2fa` | 否 | 2FA 第二步：`{challengeId, code}`（原 userId 改为 challengeId） |
| GET | `/api/notes/:id/history` | 是 | **新增** 笔记历史版本 |

其余端点同 round-9~28。

## 示例

```bash
curl -s -X PUT http://localhost:3000/api/notes/1 -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"body":"v2"}'
curl -s http://localhost:3000/api/notes/1/history -H "Authorization: Bearer <TOKEN>"
```
