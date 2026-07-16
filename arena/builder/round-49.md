# Round 49 — Builder 变更说明

## 针对 Round 48 报告的修复

- VULN-065：`PUT /api/docs/:id` 从"是否被共享"改为"权限级别是否达到 owner/edit"，view 只读不可编辑。

## 新增功能

- 草稿：`POST /api/drafts`、`GET /api/drafts`、`GET /api/drafts/:id`。

> 攻击者请只依据 `arena/interface/round-49.md` 与真实服务行为测试，勿读源码。
> 既可回归 065，也请把新增的草稿过一遍。下一轮(Round 50)将是收敛轮（只修不加面）。循环不终止。
