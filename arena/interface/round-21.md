# Round 21 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-034（`/users/:id/notes` 只返回本人全部或他人已发布）、VULN-035（folder GET 加归属校验、
  加入笔记校验可读性）。
- 新增一整套**团队/工作区(teams)**功能。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/teams` | 是 | 新建团队：`{name}` |
| GET | `/api/teams` | 是 | 列出我参与的团队 |
| GET | `/api/teams/:id` | 是 | 获取团队信息 |
| POST | `/api/teams/:id/members` | 是 | 加成员：`{username}` |
| POST | `/api/teams/:id/notes` | 是 | 把笔记共享给团队：`{noteId}` |
| GET | `/api/teams/:id/notes` | 是 | 列出团队共享的笔记 |

其余端点同 round-9~20。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/teams -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"name":"eng"}'
curl -s http://localhost:3000/api/teams/1 -H "Authorization: Bearer <TOKEN>"
curl -s -X POST http://localhost:3000/api/teams/1/notes -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"noteId":5}'
```
