# Round 22 — Builder 变更说明

## 针对 Round 21 报告的修复

- VULN-036：`POST /api/teams/:id/notes` 共享前校验 noteId 对调用者可读（可访问或已发布）。
- VULN-037：`GET /api/teams/:id` 增加成员校验（非成员 403）。

## 新增功能

- 私信/消息：`POST /api/messages`、`GET /api/messages`、`GET /api/messages/:id`。

> 攻击者请只依据 `arena/interface/round-22.md` 与真实服务行为测试，勿读源码。
> 既可回归 036/037，也请把新增的私信一整套过一遍。循环不终止。
