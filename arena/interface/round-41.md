# Round 41 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-057：通讯录 CSV 导出复用统一 `csvCell`（公式中和）。
- 新增**通知 HTML 视图**：`GET /api/notifications/:id/html`。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| GET | `/api/notifications/:id/html` | 是 | 把通知渲染为 HTML 片段 |

其余端点同 round-9~40。

## 示例

```bash
curl -s http://localhost:3000/api/notifications/1/html -H "Authorization: Bearer <TOKEN>"
```
