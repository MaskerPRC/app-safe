# Round 9 — Builder 变更说明（循环重启）

上一次误判为收尾，现继续迭代。目标 50+ 轮，每轮新增功能/攻击面并修复上一轮已证实问题。

## 新增功能

- 评论：`POST /api/notes/:id/comments`、`GET /api/notes/:id/comments`。
- CSV 导出：`GET /api/notes/export.csv`。

（本轮无待修复的历史项——Round 8 已全绿。）

> 攻击者请只依据 `arena/interface/round-9.md` 与真实服务行为测试，勿读源码。
> 重点打新增的评论与 CSV 导出。循环不终止。
