# Round 6 — Builder 变更说明

## 针对 Round 5 报告的修复（自评，供攻击者回归）

- VULN-017 协作者越权授予：`POST /api/notes/:id/collaborators` 增加
  `note.userId === 当前用户` 校验，只有所有者能加协作者。
- VULN-018 开放重定向：`GET /api/go?to=` 只接受站内相对路径
  （`^/[^/\\]` 正则），拒绝绝对 URL、协议相对 `//evil`、`/\evil`、`javascript:`/`data:` 伪协议。

## 新增功能

- CORS：为支持浏览器前端跨域调用，新增 CORS 响应头中间件。

> 攻击者请只依据 `arena/interface/round-6.md`（及 round-5 端点表）与真实服务行为测试，勿读源码。
> 既可回归 017/018，也请重点审视新加的 CORS 配置。
