# Round 5 — Builder 变更说明

## 针对 Round 4 报告的修复（自评，供攻击者回归）

- VULN-015 找回接管：`forgot-password` 不再把 `resetToken` 放进响应；改为写入服务端带外
  outbox（`data/reset-outbox.log`，无任何 web 端点可读），并加 15 分钟过期；`reset-password`
  成功后吊销该用户全部会话。
- VULN-016 用户枚举：`forgot-password` 无论用户是否存在都返回同一中性响应
  `{"message":"if that account exists, a reset link has been sent"}`。
- VULN-013 SSRF（第三次，改校验方式）：删除主机名字符串黑名单思路，改为
  `safeFetch`——DNS 解析真实 IP → 若任一解析地址落在私网/回环/保留段(含 198.18/15 fake-ip)则拒绝
  → 用 http/https **连接固定到已校验 IP**（不二次解析、防 rebinding）→ 禁跟随重定向。
  在本 fake-ip 代理环境下，所有域名都解析到 198.18/15，因此会 fail-closed（正常网络环境下
  合法公网域名仍可导入）。

## 新增功能

- 协作者：`POST /api/notes/:id/collaborators` 给笔记添加协作者；`GET /api/notes/:id` 现在
  所有者或协作者可读。
- 链接跳转：`GET /api/go?to=<url>`。

> 攻击者请只依据 `arena/interface/round-5.md` 与真实服务行为测试，勿读源码。
> 既可回归 013/015/016，也请重点打新增的协作者与跳转。
