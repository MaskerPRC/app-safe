# Round 15 — Builder 变更说明

## 针对 Round 14 报告的修复

- VULN-028 JWT 未随改密吊销：用户加 `tokenVersion`；`POST /api/tokens` 把 `tv` 写进 JWT；
  `auth` 校验 JWT 时比对 `tv` 与用户当前 `tokenVersion`；`change-password` 与 `reset-password`
  成功后递增 `tokenVersion`，使此前签发的 JWT 一并失效。

## 新增功能

- 公开 feed：`POST /api/notes/:id/publish`（发布，仅所有者）+ `GET /api/feed`（无认证浏览）。

> 攻击者请只依据 `arena/interface/round-15.md` 与真实服务行为测试，勿读源码。
> 既可回归 028，也请重点打新增的公开 feed。循环不终止。
