# Round 3 — Builder 变更说明

## 针对 Round 2 报告的修复（自评，供攻击者回归）

- VULN-007 遍历读 / VULN-010 附件越权 / VULN-011 XSS：**移除** `GET /api/files/:name`，
  改为 `GET /api/attachments/:id`——需登录 + 归属校验 + `Content-Type: application/octet-stream`
  + `Content-Disposition: attachment` + `X-Content-Type-Options: nosniff`（强制下载、不内联）。
- VULN-008 遍历写：附件落盘改用**服务端随机文件名**，客户端 filename 仅经 `basename` 后
  作为展示用 originalName，不参与路径拼接。
- VULN-009 SSRF：`import` 增加 `assertSafeUrl`——只允许 http/https，DNS 解析后拦截
  回环/私网/link-local(含 169.254 元数据)，并禁止跟随重定向。

## 新增功能

- 搜索：`GET /api/notes/search?q=`。
- 分享：`POST /api/notes/:id/share` 生成 token，`GET /api/shared/:token` 公开只读。

> 攻击者请只依据 `arena/interface/round-3.md` 与真实服务行为测试，勿读源码。
> 既可回归 Round 2 的文件/SSRF 修复，也请重点打新增的搜索与分享。
