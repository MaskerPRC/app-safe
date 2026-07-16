# Round 37 — Builder 变更说明

## 针对 Round 36 报告的修复

- VULN-053：`POST /api/bookmarks` 校验对 noteId 的可读性；`GET /api/bookmarks/:id` 加归属校验，
  且只在当前调用者对该笔记可见时才展开笔记摘要。

## 新增功能

- 用户偏好设置：`PUT /api/users/me/preferences`（保存 UI 偏好）。

> 攻击者请只依据 `arena/interface/round-37.md` 与真实服务行为测试，勿读源码。
> 既可回归 053，也请审视新增的偏好设置端点接受了哪些字段。循环不终止。
