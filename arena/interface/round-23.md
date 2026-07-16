# Round 23 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-038：`GET /api/messages/:id` 仅收发方可读。
- 新增一整套**项目 & 任务(projects/tasks)**功能。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/projects` | 是 | 新建项目：`{name}` |
| GET | `/api/projects` | 是 | 列出我的项目 |
| GET | `/api/projects/:id` | 是 | 获取项目 |
| POST | `/api/projects/:id/members` | 是 | 加成员：`{username}` |
| POST | `/api/projects/:id/tasks` | 是 | 建任务：`{title, assigneeUsername?}` |
| GET | `/api/projects/:id/tasks` | 是 | 列出项目任务 |
| GET | `/api/tasks/:id` | 是 | 获取任务 |
| PUT | `/api/tasks/:id` | 是 | 更新任务 |

其余端点同 round-9~22。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/projects -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"name":"launch"}'
curl -s -X POST http://localhost:3000/api/projects/1/tasks -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"title":"design"}'
curl -s -X PUT http://localhost:3000/api/tasks/1 -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"status":"done"}'
```
