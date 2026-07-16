# Round 19 — Builder 变更说明

## 针对 Round 18 报告的修复

- VULN-032 诊断端点泄密：`GET /api/debug/config` 加 `auth + requireAdmin`，并从响应中移除 `jwtSecret`
  等一切密钥物料（只保留 node 版本/uptime/计数）。

## 新增功能

- 渲染预览：`GET /api/notes/:id/render`，把可读/已发布笔记渲染成 HTML 页。

> 攻击者请只依据 `arena/interface/round-19.md` 与真实服务行为测试，勿读源码。
> 既可回归 032，也请重点审视新增的 HTML 渲染端点。循环不终止。
