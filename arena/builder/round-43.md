# Round 43 — Builder 变更说明

## 针对 Round 42 报告的修复

- VULN-059：`POST /api/teams/:id/transfer-ownership` 改为仅 `team.ownerId === req.userId` 可执行（成员不可）。

## 新增功能

- 兑换码/积分：`GET /api/credits`、`POST /api/redeem`（礼包码限一次）。

> 攻击者请只依据 `arena/interface/round-43.md` 与真实服务行为测试，勿读源码。
> 既可回归 059，也请审视新增的兑换码：每码"限一次"在并发下是否可靠。循环不终止。
