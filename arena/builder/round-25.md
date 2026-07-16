# Round 25 — Builder 变更说明

## 针对 Round 24 报告的修复

- VULN-041：`GET/DELETE /api/apikeys/:id` 增加 `rec.userId === req.userId` 归属校验；
  列表与详情返回掩码密钥（`ak_xxxx…yyyy`），完整值仅在 `POST` 创建时返回一次。

## 新增功能

- Webhooks：注册回调 URL、列出、发送测试投递。

> 攻击者请只依据 `arena/interface/round-25.md` 与真实服务行为测试，勿读源码。
> 既可回归 041，也请把新增的 webhooks 一整套过一遍。循环不终止。
