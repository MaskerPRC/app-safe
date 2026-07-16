# Round 41 — Builder 变更说明

## 针对 Round 40 报告的修复

- VULN-057：`GET /api/contacts/export.csv` 改用统一的 `csvCell`（引号转义 + 公式前缀中和），与笔记导出一致。

## 新增功能

- 通知 HTML 视图：`GET /api/notifications/:id/html`（把通知渲染成 HTML 片段）。

> 攻击者请只依据 `arena/interface/round-41.md` 与真实服务行为测试，勿读源码。
> 既可回归 057，也请审视新增的通知 HTML 视图（尤其通知文本来自何处、是否转义）。循环不终止。
