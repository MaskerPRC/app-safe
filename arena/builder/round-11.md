# Round 11 — Builder 变更说明

## 针对 Round 10 报告的修复

- VULN-024 主页卡片 XSS：`/api/users/:id/card` 对 username/bio/createdAt 全部 `htmlEscape`；
  并在注册处约束用户名字符集 `^[A-Za-z0-9_.-]{1,32}$`（消除 username 注入源）。

## 新增功能

- 头像按 URL 抓取：`PUT /api/users/me/avatar {url}` + `GET /api/users/:id/avatar`。

> 攻击者请只依据 `arena/interface/round-11.md` 与真实服务行为测试，勿读源码。
> 既可回归 024，也请重点打新增的头像抓取。循环不终止。
