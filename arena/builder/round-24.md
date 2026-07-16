# Round 24 — Builder 变更说明

## 针对 Round 23 报告的修复

- VULN-039：`GET/PUT /api/tasks/:id` 先由 task 反查 project 并校验成员身份；PUT 只允许白名单字段
  （title/status[白名单]/assigneeUsername），禁改 projectId。
- VULN-040：`GET /api/projects/:id` 增加成员校验（同步 teams VULN-037 的修法）。

## 新增功能

- API 密钥：生成/列出/获取/吊销；密钥可用于 `Authorization: Bearer <key>` 认证。

> 攻击者请只依据 `arena/interface/round-24.md` 与真实服务行为测试，勿读源码。
> 既可回归 039/040，也请把新增的 API 密钥一整套过一遍。循环不终止。
