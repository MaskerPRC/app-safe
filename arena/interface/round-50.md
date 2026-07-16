# Round 50 — Notes API 接口清单（CONVERGENCE / 终轮）

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`

## 本轮变化

- 修复 VULN-066：`GET /api/drafts/:id` 增加归属校验。
- **收敛轮：不再新增功能/攻击面。** 请对全部历史发现做最终回归，若找不到新洞
  报 `findings_count: 0` 收尾。

端点集合与 round-49 相同（40+ 端点，20+ 子系统）。

## 说明

这是 50 轮自对抗的最后一轮。终版 prompt 库见 `arena/PROMPT-LIBRARY.md`（覆盖全部 66 案例）。
