# Round 38 — Builder 变更说明

## 针对 Round 37 报告的修复

- VULN-054：`PUT /api/users/me/preferences` 改为只接受白名单 UI 字段（theme/language/density/timezone），
  写入独立的 `req.user.preferences` 子对象，绝不触碰 role/plan/id 等。

## 新增功能

- 提醒：`POST /api/reminders`、`GET /api/reminders`、`GET /api/reminders/:id`。

> 攻击者请只依据 `arena/interface/round-38.md` 与真实服务行为测试，勿读源码。
> 既可回归 054，也请把新增的提醒过一遍。循环不终止。
