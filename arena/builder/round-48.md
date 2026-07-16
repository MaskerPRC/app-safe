# Round 48 — Builder 变更说明

## 针对 Round 47 报告的修复

- VULN-064：`GET /api/media/:id` 不再采信上传者 `contentType`，强制
  `application/octet-stream` + `X-Content-Type-Options: nosniff` + `Content-Disposition: attachment`。

## 新增功能

- 协作文档：`POST /api/docs`、`POST /api/docs/:id/share`（view/edit）、`GET /api/docs/:id`、`PUT /api/docs/:id`。

> 攻击者请只依据 `arena/interface/round-48.md` 与真实服务行为测试，勿读源码。
> 既可回归 064，也请审视新增的文档共享：view 与 edit 权限在编辑时是否被正确区分。循环不终止。
