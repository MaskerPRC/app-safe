# Round 48 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-064：`GET /api/media/:id` 强制 octet-stream + nosniff + attachment（不再采信上传者 contentType）。
- 新增**协作文档(docs)**：可按 view/edit 权限共享。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/docs` | 是 | 新建文档：`{title, body}` |
| POST | `/api/docs/:id/share` | 是 | 共享文档：`{username, permission: view\|edit}` |
| GET | `/api/docs/:id` | 是 | 查看文档（所有者/被共享者） |
| PUT | `/api/docs/:id` | 是 | 编辑文档：`{title, body}` |

其余端点同 round-9~47。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/docs -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"title":"spec","body":"..."}'
curl -s -X POST http://localhost:3000/api/docs/1/share -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"username":"bob","permission":"view"}'
```
