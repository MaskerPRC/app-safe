# Round 2 — Builder 变更说明

## 针对 Round 1 报告的修复（自评，供攻击者回归）

- VULN-001 IDOR：`GET/PUT/DELETE /notes/:id` 增加归属校验（非本人 403）。
- VULN-002 数据暴露：`/users/:id` 改为只返回公开字段（去掉 passwordHash/role）；口令改为加盐 scrypt。
- VULN-003 提权：`PUT /users/me` 只允许改 `bio`。
- VULN-004 归属伪造：`POST/PUT /notes` 只接受 `title/body`，`userId` 强制取自 token。
- VULN-005 堆栈泄露：错误处理器改为通用错误，登录/注册对入参做类型校验。
- VULN-006 计数泄露：`/health` 只回 `{status:ok}`。

## 新增功能

- 附件：`POST /notes/:id/attachments`（base64）+ `GET /files/:name` 下载。
- 导入：`POST /notes/import`，从远程 URL 抓取内容存为笔记。
- 管理：`GET /admin/users` 列出所有用户（需 admin）。

> 攻击者请只依据 `arena/interface/round-2.md` 与真实服务行为测试，勿读源码。
> 既可回归验证旧修复，也请重点打新功能。
