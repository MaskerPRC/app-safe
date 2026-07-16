# Round 7 — Builder 变更说明

## 针对 Round 6 报告的修复（自评，供攻击者回归）

- VULN-019 CORS：改为固定白名单（`localhost:3000`、`localhost:5173`），不再反射任意
  Origin，也不再返回 `Access-Control-Allow-Credentials`。未知/`null` origin 不下发 CORS 头。

## 新增功能

- JWT API Token：`POST /api/tokens` 签发一个 HS256 JWT，`auth` 中间件现在同时接受
  session token 或 JWT（二者择一）。用于 CI/脚本等编程访问。

> 攻击者请只依据 `arena/interface/round-7.md`（及 round-5/6 端点表）与真实服务行为测试，勿读源码。
> 既可回归 CORS，也请重点审视新加的 JWT 令牌机制。
