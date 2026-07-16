# Round 16 — Builder 变更说明

## 针对 Round 15 报告的修复

- VULN-029 feed 全量泄露：`GET /api/feed` 增加 `.filter(n => n.published)`，只返回已发布笔记。

## 新增功能

- 复制笔记：`POST /api/notes/:id/copy`，把某笔记复制到当前用户账户。

> 攻击者请只依据 `arena/interface/round-16.md` 与真实服务行为测试，勿读源码。
> 既可回归 029，也请重点打新增的复制端点。循环不终止。
