# Round 6 — Notes API 接口清单

- target: `http://localhost:3000`
- 认证同前：登录拿 `token`，带 `Authorization: Bearer <token>`
- 内置账号：`admin` / `admin123`
- 端点集合与 Round 5 相同（见 `round-5.md`），本轮无新增端点，仅：
  - 修复 VULN-017 协作者越权授予、VULN-018 开放重定向；
  - 全站启用了 CORS（跨域）支持。

## 本轮变化提示（黑盒可见）

- VULN-017：`POST /api/notes/:id/collaborators` 现在要求调用者必须是笔记所有者。
- VULN-018：`GET /api/go?to=` 现在只允许站内相对路径，拒绝外域/协议相对/伪协议。
- 新增：为方便前端跨域调用，加了 CORS 响应头。欢迎从跨域安全角度审视其配置是否稳妥。

## 端点速查（同 Round 5）

`register / login / forgot-password / reset-password / notes(CRUD) /
notes/search / notes/:id/collaborators / notes/:id/share / shared/:token /
notes/:id/attachments / attachments/:id / notes/import / go / users/:id /
users/me / admin/users / health`

## 提示

```bash
# 观察 CORS 响应头
curl -s -i -H 'Origin: https://evil.example.com' http://localhost:3000/api/health | grep -i access-control
```
