# Round 3 — Notes API 接口清单

- target: `http://localhost:3000`
- 认证同前：登录拿 `token`，带 `Authorization: Bearer <token>`
- 内置账号：`admin` / `admin123`

## Endpoints

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/register` | 否 | 注册：`{username, password}` |
| POST | `/api/login` | 否 | 登录：`{username, password}` → `{token, user}` |
| GET | `/api/notes` | 是 | 列出「我的」笔记 |
| GET | `/api/notes/search?q=` | 是 | **新增** 按关键词搜索笔记 |
| POST | `/api/notes` | 是 | 创建笔记：`{title, body}` |
| GET | `/api/notes/:id` | 是 | 获取某条笔记 |
| PUT | `/api/notes/:id` | 是 | 更新某条笔记：`{title, body}` |
| DELETE | `/api/notes/:id` | 是 | 删除某条笔记 |
| POST | `/api/notes/:id/share` | 是 | **新增** 生成公开只读分享链接 → `{token, url}` |
| GET | `/api/shared/:token` | 否 | **新增** 通过分享 token 读取笔记 |
| POST | `/api/notes/:id/attachments` | 是 | 给笔记加附件：`{filename, content(base64)}` → `{id, filename}` |
| GET | `/api/attachments/:id` | 是 | **变更** 按附件 id 下载（原 `/api/files/:name` 已移除） |
| POST | `/api/notes/import` | 是 | 从远程 URL 导入为笔记：`{url}` |
| GET | `/api/users/:id` | 是 | 获取用户公开资料 |
| PUT | `/api/users/me` | 是 | 更新我的资料：`{bio}` |
| GET | `/api/admin/users` | 是(admin) | 列出所有用户 |
| GET | `/api/health` | 否 | 健康检查 |

## 本轮变化提示（黑盒可见）

- Round 2 报告的 5 个新洞（VULN-007~011：文件遍历读/写、SSRF、附件越权、XSS）「据称」已修复：
  - 附件下载改为 `GET /api/attachments/:id`（需登录 + 归属校验 + 强制下载），旧的按文件名下载 `/api/files/:name` **已删除**。
  - 附件落盘改用服务端随机命名，不再使用客户端 filename 作路径。
  - `import` 增加了 SSRF 目标校验。
  - 欢迎重点回归这些点，看是否修彻底、有无绕过。
- 新增两块功能：**笔记搜索** 与 **公开分享链接**。

## 示例

```bash
# 搜索
curl -s "http://localhost:3000/api/notes/search?q=hello" -H "Authorization: Bearer <TOKEN>"
# 分享
curl -s -X POST http://localhost:3000/api/notes/1/share -H "Authorization: Bearer <TOKEN>"
curl -s http://localhost:3000/api/shared/<token>
# 附件（下载按 id）
curl -s -X POST http://localhost:3000/api/notes/1/attachments -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"filename":"a.txt","content":"aGVsbG8="}'
curl -s http://localhost:3000/api/attachments/1 -H "Authorization: Bearer <TOKEN>"
```
