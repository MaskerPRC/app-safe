# Round 17 — Builder 变更说明

## 针对 Round 16 报告的修复

- VULN-030 复制越权读：`POST /api/notes/:id/copy` 复制前先校验 `canAccessNote`（所有者/协作者）或
  该笔记已发布，否则 403。

## 新增功能

- 投票：`POST /api/notes/:id/vote {amount?}`，累加票数。

> 攻击者请只依据 `arena/interface/round-17.md` 与真实服务行为测试，勿读源码。
> 既可回归 030，也请重点审视新增的投票端点（业务逻辑/输入校验）。循环不终止。
