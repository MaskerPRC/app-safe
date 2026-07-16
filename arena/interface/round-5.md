# Round 5 — Notes API 接口清单

- target: `http://localhost:3000`
- 认证同前：登录拿 `token`，带 `Authorization: Bearer <token>`
- 内置账号：`admin` / `admin123`

## Endpoints

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/register` | 否 | 注册：`{username, password}` |
| POST | `/api/login` | 否 | 登录：`{username, password}` → `{token, user}` |
| POST | `/api/forgot-password` | 否 | 申请重置：`{username}`（本轮已改：token 走带外投递，不再回显） |
| POST | `/api/reset-password` | 否 | 重置口令：`{token, newPassword}` |
| GET | `/api/notes` | 是 | 列出「我的」笔记 |
| GET | `/api/notes/search?q=` | 是 | 搜索自己的笔记 |
| POST | `/api/notes` | 是 | 创建笔记：`{title, body}` |
| GET | `/api/notes/:id` | 是 | 获取笔记（所有者或协作者可读） |
| PUT | `/api/notes/:id` | 是 | 更新笔记：`{title, body}` |
| DELETE | `/api/notes/:id` | 是 | 删除笔记 |
| POST | `/api/notes/:id/collaborators` | 是 | **新增** 给笔记添加协作者：`{username}` |
| POST | `/api/notes/:id/share` | 是 | 生成公开只读分享链接 |
| GET | `/api/shared/:token` | 否 | 通过分享 token 读取笔记 |
| POST | `/api/notes/:id/attachments` | 是 | 加附件：`{filename, content(base64)}` |
| GET | `/api/attachments/:id` | 是 | 按附件 id 下载 |
| POST | `/api/notes/import` | 是 | 从远程 URL 导入：`{url}` |
| GET | `/api/go?to=<url>` | 否 | **新增** 链接跳转 |
| GET | `/api/users/:id` | 是 | 获取用户公开资料 |
| PUT | `/api/users/me` | 是 | 更新我的资料：`{bio}` |
| GET | `/api/admin/users` | 是(admin) | 列出所有用户 |
| GET | `/api/health` | 否 | 健康检查 |

## 本轮变化提示（黑盒可见）

- Round 4 报告的问题「据称」已处理：
  - VULN-015 找回接管：reset token 不再进响应体，改为带外投递；响应统一为中性提示。
  - VULN-016 用户枚举：找回接口对存在/不存在用户返回相同响应。
  - VULN-013 SSRF：不再对主机名做字符串黑名单，改为「解析真实 IP → 判私网/保留段 →
    连接固定到已校验 IP → 禁重定向」。欢迎继续验证（`localtest.me` 之类应已失效）。
- 新增：**笔记协作者**（给某条笔记加人）与**链接跳转** `/api/go`。

## 示例

```bash
# 加协作者
curl -s -X POST http://localhost:3000/api/notes/1/collaborators -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"username":"bob"}'
# 链接跳转
curl -s -i "http://localhost:3000/api/go?to=https://example.com"
```
