# Round 33 — Builder 变更说明

## 针对 Round 32 报告的修复

- VULN-049：`GET /api/export/:id` 增加 `job.userId === req.userId` 归属校验。

## 新增功能

- 评论编辑/删除：`PUT /api/comments/:id`、`DELETE /api/comments/:id`。

> 攻击者请只依据 `arena/interface/round-33.md` 与真实服务行为测试，勿读源码。
> 既可回归 049，也请审视新增的评论编辑/删除的写侧权限。循环不终止。
