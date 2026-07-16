# Round 34 — Builder 变更说明

## 针对 Round 33 报告的修复

- VULN-050：`PUT/DELETE /api/comments/:id` 增加 `canModerateComment`（作者本人或该评论所属笔记的所有者）校验。

## 新增功能

- 通讯录：`POST /api/contacts`、`GET /api/contacts`、`GET /api/contacts/:id`。

> 攻击者请只依据 `arena/interface/round-34.md` 与真实服务行为测试，勿读源码。
> 既可回归 050，也请把新增的通讯录过一遍（创建与单条读取）。循环不终止。
