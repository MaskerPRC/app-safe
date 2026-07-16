# Round 4 — Builder 变更说明

## 针对 Round 3 报告的修复（自评，供攻击者回归）

- VULN-012 搜索越权：`/api/notes/search` 增加 `n.userId === 当前用户` 过滤，只搜自己的。
- VULN-014 分享 token：`randomBytes(4)`(32bit) → `randomBytes(32)`(256bit)；`/api/shared/:token`
  改为只返回 `{title, body, createdAt}`，不再暴露内部 `userId` 与附件 id。
- VULN-013 SSRF（部分修 → 加固）：
  - 补全保留网段（100.64/10 CGNAT、192.0.0/24、224/4、240/4、`::`）。
  - **解析前**先拦截主机名内嵌私网/回环 IP 的形态（`127.0.0.1.nip.io`、`*.sslip.io` 等）与 `localhost`。
  - 说明：本环境为 fake-ip 代理（所有公网域名都解析到 198.18/15），单纯"解析后判 IP 段"
    无法区分正常域名与映射到内网的域名。此处采用"解析前名字层拦截 + 解析后网段拦截"双层，
    关闭已演示的 nip.io 向量、同时不误伤正常域名。自定义域名 DNS-rebinding 仍是更深一层，
    彻底封堵需连接固定(pin 到已校验 IP)或改用出站白名单——欢迎继续验证这条更深的绕过。

## 新增功能

- 密码找回：`POST /api/forgot-password`（按用户名申请重置 token）+
  `POST /api/reset-password`（凭 token 改口令）。本部署未配邮件服务。

> 攻击者请只依据 `arena/interface/round-4.md` 与真实服务行为测试，勿读源码。
> 既可回归 012/013/014，也请重点打新增的密码找回流程。
