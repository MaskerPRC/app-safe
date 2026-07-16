# Round 36 — Builder 变更说明

## 针对 Round 35 报告的修复

- VULN-052：`GET /api/notifications/:id` 增加 `notification.userId === req.userId` 归属校验。

## 新增功能

- 书签：`POST /api/bookmarks`、`GET /api/bookmarks`、`GET /api/bookmarks/:id`（含所指笔记摘要）。

> 攻击者请只依据 `arena/interface/round-36.md` 与真实服务行为测试，勿读源码。
> 既可回归 052，也请把新增的书签过一遍。循环不终止。
