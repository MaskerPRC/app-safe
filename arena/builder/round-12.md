# Round 12 — Builder 变更说明

## 针对 Round 11 报告的修复

- VULN-025 头像 SSRF：`PUT /api/users/me/avatar` 改为调用统一的 `safeFetch`（解析 IP→判段→pin→禁重定向），
  与 `import` 复用同一套出站防护。

## 新增功能

- 管理端改角色：`POST /api/admin/users/:id/role`。

> 攻击者请只依据 `arena/interface/round-12.md` 与真实服务行为测试，勿读源码。
> 既可回归 025，也请重点审视新增的管理端改角色端点。循环不终止。
