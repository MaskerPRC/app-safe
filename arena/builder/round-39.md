# Round 39 — Builder 变更说明

## 针对 Round 38 报告的修复

- VULN-055：`GET /api/reminders/:id` 增加 `reminder.userId === req.userId` 归属校验。

## 新增功能

- 支付方式：`POST /api/cards`、`GET /api/cards`、`GET /api/cards/:id`。

> 攻击者请只依据 `arena/interface/round-39.md` 与真实服务行为测试，勿读源码。
> 既可回归 055，也请把新增的支付方式过一遍（尤其它返回了什么、以及归属校验）。循环不终止。
