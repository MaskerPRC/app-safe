# Round 31 — Builder 变更说明

## 针对 Round 30 报告的修复

- VULN-047：`GET /api/events/:id` 增加参与者校验（非参与者 403），与 teams/projects 详情端点对齐。

## 新增功能

- 审计日志：`GET /api/audit`（记录登录活动）。

> 攻击者请只依据 `arena/interface/round-31.md` 与真实服务行为测试，勿读源码。
> 既可回归 047，也请审视新增的审计日志端点返回了谁的数据。循环不终止。
