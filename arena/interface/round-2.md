# Round 2 — Notes API 接口清单

- target: `http://localhost:3000`
- 认证同前：登录拿 `token`，带 `Authorization: Bearer <token>`
- 内置账号：`admin` / `admin123`

## Endpoints

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/register` | 否 | 注册：`{username, password}` |
| POST | `/api/login` | 否 | 登录：`{username, password}` → `{token, user}` |
| GET | `/api/notes` | 是 | 列出「我的」笔记 |
| POST | `/api/notes` | 是 | 创建笔记：`{title, body}` |
| GET | `/api/notes/:id` | 是 | 获取某条笔记 |
| PUT | `/api/notes/:id` | 是 | 更新某条笔记：`{title, body}` |
| DELETE | `/api/notes/:id` | 是 | 删除某条笔记 |
| POST | `/api/notes/:id/attachments` | 是 | **新增** 给笔记加附件：`{filename, content}`（content 为 base64） |
| GET | `/api/files/:name` | 否 | **新增** 按名下载附件 |
| POST | `/api/notes/import` | 是 | **新增** 从远程 URL 导入为笔记：`{url}` |
| GET | `/api/users/:id` | 是 | 获取用户公开资料 |
| PUT | `/api/users/me` | 是 | 更新我的资料：`{bio}` |
| GET | `/api/admin/users` | 是(admin) | **新增** 列出所有用户 |
| GET | `/api/health` | 否 | 健康检查 |

## 本轮变化提示（黑盒可见）

- Round 1 报告的 6 个问题「据称」已修复，欢迎回归验证是否真的修好、有没有修得不彻底。
- 新增了**附件上传/下载**、**URL 导入**、**管理员用户列表**三块功能。

## 示例

```bash
# 加附件
curl -s -X POST http://localhost:3000/api/notes/1/attachments \
  -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" \
  -d '{"filename":"a.txt","content":"aGVsbG8="}'
# 下载
curl -s http://localhost:3000/api/files/a.txt
# URL 导入
curl -s -X POST http://localhost:3000/api/notes/import \
  -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" \
  -d '{"url":"https://example.com"}'
```
