# Round 35 — Builder 变更说明

## 针对 Round 34 报告的修复

- VULN-051：`GET /api/contacts/:id` 增加 `contact.userId === req.userId` 归属校验。

## 新增功能

- 通知：收到私信生成通知；`GET /api/notifications`、`GET /api/notifications/:id`、
  `POST /api/notifications/:id/read`。

> 攻击者请只依据 `arena/interface/round-35.md` 与真实服务行为测试，勿读源码。
> 既可回归 051，也请把新增的通知一整套过一遍。循环不终止。
