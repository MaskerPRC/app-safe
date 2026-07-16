# Round 26 — Builder 变更说明

## 针对 Round 25 报告的修复

- VULN-042：`POST /api/webhooks/:id/test` 的出站请求改走统一 `safeFetch`（解析 IP→判段→pin→禁重定向），
  与 import/avatar 复用同一封装。

## 新增功能

- 订阅/计费：`GET /api/subscription`、`POST /api/subscription/upgrade`、`GET /api/analytics`（pro-only）。

> 攻击者请只依据 `arena/interface/round-26.md` 与真实服务行为测试，勿读源码。
> 既可回归 042，也请审视新增的订阅升级流程与 pro-only 功能的授权。循环不终止。
