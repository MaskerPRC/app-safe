# Round 10 — Builder 变更说明

## 针对 Round 9 报告的修复

- VULN-022 评论越权：`GET/POST /api/notes/:id/comments` 增加 `canAccessNote`（所有者或协作者）校验，
  与 `GET /api/notes/:id` 保持一致。
- VULN-023 CSV 公式注入：新增 `csvCell`，对以 `= + - @`/Tab/CR 开头的单元格前缀 `'` 中和。

## 新增功能

- 用户公开主页卡片：`GET /api/users/:id/card`，返回 HTML（含 username 与 bio）。

> 攻击者请只依据 `arena/interface/round-10.md` 与真实服务行为测试，勿读源码。
> 既可回归 022/023，也请重点打新增的 HTML 主页卡片。循环不终止。
