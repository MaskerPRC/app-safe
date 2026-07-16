# Round 23 — Builder 变更说明

## 针对 Round 22 报告的修复

- VULN-038：`GET /api/messages/:id` 仅当调用者是 `fromId` 或 `toId` 才返回，否则 403。

## 新增功能

- 项目 & 任务：项目 CRUD/加成员，项目内任务的创建/列出，任务的获取/更新。

> 攻击者请只依据 `arena/interface/round-23.md` 与真实服务行为测试，勿读源码。
> 既可回归 038，也请把新增的项目/任务一整套过一遍。循环不终止。
