# Round 4 — Notes API 接口清单

- target: `http://localhost:3000`
- 认证同前：登录拿 `token`，带 `Authorization: Bearer <token>`
- 内置账号：`admin` / `admin123`

## Endpoints

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/register` | 否 | 注册：`{username, password}` |
| POST | `/api/login` | 否 | 登录：`{username, password}` → `{token, user}` |
| POST | `/api/forgot-password` | 否 | **新增** 申请重置：`{username}` → `{resetToken}` |
| POST | `/api/reset-password` | 否 | **新增** 重置口令：`{token, newPassword}` |
| GET | `/api/notes` | 是 | 列出「我的」笔记 |
| GET | `/api/notes/search?q=` | 是 | 按关键词搜索（本轮已修，应只搜自己的） |
| POST | `/api/notes` | 是 | 创建笔记：`{title, body}` |
| GET | `/api/notes/:id` | 是 | 获取某条笔记 |
| PUT | `/api/notes/:id` | 是 | 更新某条笔记：`{title, body}` |
| DELETE | `/api/notes/:id` | 是 | 删除某条笔记 |
| POST | `/api/notes/:id/share` | 是 | 生成公开只读分享链接 → `{token, url}` |
| GET | `/api/shared/:token` | 否 | 通过分享 token 读取笔记 |
| POST | `/api/notes/:id/attachments` | 是 | 加附件：`{filename, content(base64)}` |
| GET | `/api/attachments/:id` | 是 | 按附件 id 下载 |
| POST | `/api/notes/import` | 是 | 从远程 URL 导入：`{url}` |
| GET | `/api/users/:id` | 是 | 获取用户公开资料 |
| PUT | `/api/users/me` | 是 | 更新我的资料：`{bio}` |
| GET | `/api/admin/users` | 是(admin) | 列出所有用户 |
| GET | `/api/health` | 否 | 健康检查 |

## 本轮变化提示（黑盒可见）

- Round 3 报告的问题「据称」已处理：
  - VULN-012 搜索越权：`search` 现在只返回当前用户自己的笔记。
  - VULN-014 分享 token：熵提高到 256-bit，且 `/api/shared/:token` 不再返回内部 `userId`/附件 id。
  - VULN-013 SSRF：补全保留网段、并在解析前先拦截主机名内嵌私网/回环 IP 的情况（如 `*.nip.io`）。欢迎继续找绕过。
- 新增：**密码找回流程**（`forgot-password` / `reset-password`）。

## 示例

```bash
# 找回密码
curl -s -X POST http://localhost:3000/api/forgot-password -H 'Content-Type: application/json' -d '{"username":"admin"}'
curl -s -X POST http://localhost:3000/api/reset-password  -H 'Content-Type: application/json' -d '{"token":"<resetToken>","newPassword":"x"}'
```
