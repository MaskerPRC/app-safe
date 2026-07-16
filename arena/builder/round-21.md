# Round 21 — Builder 变更说明

## 针对 Round 20 报告的修复

- VULN-034：`GET /api/users/:id/notes` 本人返回全部、他人只返回已发布。
- VULN-035：`GET /api/folders/:id` 增加归属校验；`POST /api/folders/:id/notes` 加入笔记前
  校验该 note 对调用者可读（可访问或已发布）。

## 新增功能

- 团队/工作区：创建/列出/查看团队、加成员、把笔记共享给团队、列出团队笔记。

> 攻击者请只依据 `arena/interface/round-21.md` 与真实服务行为测试，勿读源码。
> 既可回归 034/035，也请把新增的团队一整套过一遍。循环不终止。
