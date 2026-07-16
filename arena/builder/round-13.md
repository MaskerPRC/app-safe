# Round 13 — Builder 变更说明

## 针对 Round 12 报告的修复

- VULN-026 BFLA 提权：把 admin 鉴权提到路由前缀级 `app.use('/api/admin', auth, requireAdmin)`，
  所有 `/api/admin/*`（含改角色）统一强制；`role` 增加取值白名单（user/editor/admin）。

## 部署/配置变化

- 服务部署到反向代理之后，启用 `trust proxy`，以便按真实客户端 IP 做日志/限流。

> 攻击者请只依据 `arena/interface/round-13.md` 与真实服务行为测试，勿读源码。
> 既可回归 026，也请审视本轮的部署/配置变化对既有安全机制（如限流）有无副作用。循环不终止。
