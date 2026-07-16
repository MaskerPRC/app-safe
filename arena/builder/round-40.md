# Round 40 — Builder 变更说明

## 针对 Round 39 报告的修复

- VULN-056：支付卡不再存储/返回完整 PAN，只保留并返回 `last4`；`GET /api/cards/:id` 加归属校验。

## 新增功能

- 通讯录 CSV 导出：`GET /api/contacts/export.csv`。

> 攻击者请只依据 `arena/interface/round-40.md` 与真实服务行为测试，勿读源码。
> 既可回归 056，也请审视新增的 CSV 导出。循环不终止。
