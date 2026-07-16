# Round 20 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-033：`GET /api/notes/:id/render` 的 body 现在也做 HTML 转义。
- 新增一整套**文件夹(folders)**功能，以及**列出某用户的笔记**。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| GET | `/api/users/:id/notes` | 是 | **新增** 列出某用户的笔记 |
| POST | `/api/folders` | 是 | **新增** 新建文件夹：`{name}` |
| GET | `/api/folders` | 是 | **新增** 列出我的文件夹 |
| GET | `/api/folders/:id` | 是 | **新增** 获取某文件夹（含其中笔记） |
| PUT | `/api/folders/:id` | 是 | **新增** 更新文件夹 |
| DELETE | `/api/folders/:id` | 是 | **新增** 删除文件夹 |
| POST | `/api/folders/:id/notes` | 是 | **新增** 把某笔记加入文件夹：`{noteId}` |

其余端点同 round-9~19。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/folders -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"name":"work"}'
curl -s http://localhost:3000/api/folders/1 -H "Authorization: Bearer <TOKEN>"
curl -s -X POST http://localhost:3000/api/folders/1/notes -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"noteId":5}'
```
