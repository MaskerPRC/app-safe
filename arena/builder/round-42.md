# Round 42 — Builder 变更说明

## 针对 Round 41 报告的修复

- VULN-058：`GET /api/notifications/:id/html` 渲染前对通知文本 `htmlEscape`。

## 新增功能

- 团队所有权转移：`POST /api/teams/:id/transfer-ownership`。

> 攻击者请只依据 `arena/interface/round-42.md` 与真实服务行为测试，勿读源码。
> 既可回归 058，也请审视新增的所有权转移：谁有权执行这个动作？循环不终止。
