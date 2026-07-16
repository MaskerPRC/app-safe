# Round 27 — Builder 变更说明

## 针对 Round 26 报告的修复

- VULN-043：`POST /api/subscription/upgrade` 改为返回 402（须走支付），不再凭客户端请求改套餐；
  套餐变更收敛到 admin-only `POST /api/admin/users/:id/plan`（代表已验证支付/人工授予），并加 plan 白名单。

## 新增功能

- 双因子认证：`GET /api/2fa`、`POST /api/2fa/enable`、`POST /api/2fa/disable`。

> 攻击者请只依据 `arena/interface/round-27.md` 与真实服务行为测试，勿读源码。
> 既可回归 043，也请审视新增的 2FA——尤其是它是否在认证流程中真正被强制。循环不终止。
