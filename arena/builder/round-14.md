# Round 14 — Builder 变更说明

## 针对 Round 13 报告的修复

- VULN-027 XFF 绕过限流：`trust proxy` 从 `true` 改为只信任具体反代 IP
  （`process.env.TRUSTED_PROXY || '10.0.0.1'`），客户端伪造的 X-Forwarded-For 不再被采信，
  `req.ip` 回落为真实来源，限流按不可伪造 IP 计数。

## 新增功能

- 登录态改密码：`POST /api/change-password`（校验当前口令，成功后撤销本用户 session）。

> 攻击者请只依据 `arena/interface/round-14.md` 与真实服务行为测试，勿读源码。
> 既可回归 027，也请重点审视新增的改密码流程（尤其是会话/令牌撤销是否彻底）。循环不终止。
