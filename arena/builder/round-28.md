# Round 28 — Builder 变更说明

## 针对 Round 27 报告的修复

- VULN-044：2FA 现在在登录流程中强制。密码校验通过后，若账户启用 2FA，则不直接发 token，而返回
  `{twofaRequired:true, userId}`，需 `POST /api/login/2fa {userId, code}` 校验 TOTP 后才发 token；
  `POST /api/2fa/disable` 需提交有效当前 2FA 码方可关闭。

## 新增功能

- 标签：`POST /api/notes/:id/tags`、`GET /api/tags/:tag`。

> 攻击者请只依据 `arena/interface/round-28.md` 与真实服务行为测试，勿读源码。
> 既可回归 044（2FA 是否真生效），也请审视新增的标签检索。循环不终止。
