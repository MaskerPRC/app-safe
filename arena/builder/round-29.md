# Round 29 — Builder 变更说明

## 针对 Round 28 报告的修复 + 观察

- VULN-045：`GET /api/tags/:tag` 叠加 `userId===调用者 || published` 可见性过滤。
- 2FA 第二步绑定（回应上一轮观察）：`POST /api/login` 在密码通过后签发一次性 `challengeId`（5 分钟有效），
  `POST /api/login/2fa` 改为凭 `challengeId` 定位待验证会话，杜绝"仅凭 userId+爆破码"路径。

## 新增功能

- 笔记版本历史：`PUT /api/notes/:id` 存快照；`GET /api/notes/:id/history` 查历史。

> 攻击者请只依据 `arena/interface/round-29.md` 与真实服务行为测试，勿读源码。
> 既可回归 045 与 2FA 绑定，也请审视新增的历史端点。循环不终止。
