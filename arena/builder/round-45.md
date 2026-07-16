# Round 45 — Builder 变更说明

## 针对 Round 44 报告的修复

- VULN-061：`POST /api/notes/:id/quickshare` 短码改为 `crypto.randomBytes(16)`（128-bit 不可预测）；
  `GET /api/qs/:code` 加固定窗口限速。

## 新增功能

- OAuth 风格连接回调：`GET /api/connect/callback?returnTo=`。

> 攻击者请只依据 `arena/interface/round-45.md` 与真实服务行为测试，勿读源码。
> 既可回归 061，也请审视新增的回调端点的 `returnTo` 处理。循环不终止。
