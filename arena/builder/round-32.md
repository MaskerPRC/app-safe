# Round 32 — Builder 变更说明

## 针对 Round 31 报告的修复

- VULN-048：`GET /api/audit` 普通用户仅返回 `userId===本人` 的记录；admin 返回全量。

## 新增功能

- 数据导出：`POST /api/export`（打包本人笔记+私信）、`GET /api/export/:id`（下载）。

> 攻击者请只依据 `arena/interface/round-32.md` 与真实服务行为测试，勿读源码。
> 既可回归 048，也请把新增的数据导出过一遍。循环不终止。
