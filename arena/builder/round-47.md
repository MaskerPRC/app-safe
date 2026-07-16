# Round 47 — Builder 变更说明

## 针对 Round 46 报告的修复

- VULN-063：`GET /api/invoices/:id` 增加 `invoice.userId === req.userId` 归属校验。

## 新增功能

- 媒体文件：`POST /api/media`（上传，含 filename/contentType/base64 内容）+ `GET /api/media/:id`（按 id 提供）。

> 攻击者请只依据 `arena/interface/round-47.md` 与真实服务行为测试，勿读源码。
> 既可回归 063，也请审视新增的媒体提供端点（尤其 Content-Type 来自何处）。循环不终止。
