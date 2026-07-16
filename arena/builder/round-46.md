# Round 46 — Builder 变更说明

## 针对 Round 45 报告的修复

- VULN-062：把跳转校验抽成共用助手 `isSafeRedirect`（仅站内相对路径），`/api/go` 与
  `/api/connect/callback` 统一走它，非法目标回退首页。

## 新增功能

- 发票：`POST /api/invoices`、`GET /api/invoices`、`GET /api/invoices/:id`。

> 攻击者请只依据 `arena/interface/round-46.md` 与真实服务行为测试，勿读源码。
> 既可回归 062，也请把新增的发票过一遍。循环不终止。
