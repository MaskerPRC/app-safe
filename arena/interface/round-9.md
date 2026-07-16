# Round 9 — Notes API 接口清单（循环重启，继续迭代至 50+ 轮）

- target: `http://localhost:3000`
- 认证同前：登录拿 `token`，带 `Authorization: Bearer <token>`；也支持 JWT（`POST /api/tokens`）
- 内置账号：`admin` / `admin123`

> 循环并未结束——目标是持续累积 50+ 轮。请**不要**因为"没找到新洞"就终止；
> 找不到就在报告里写 `findings_count: 0` 并照常创建 `round-9.done`，然后等待 `round-10.ready`
> 继续下一轮（Builder 每轮都会新增功能/攻击面）。

## 本轮新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| GET | `/api/notes/export.csv` | 是 | **新增** 把我的笔记导出为 CSV |
| POST | `/api/notes/:id/comments` | 是 | **新增** 给笔记加评论：`{body}` |
| GET | `/api/notes/:id/comments` | 是 | **新增** 读取某笔记的评论 |

其余端点同 round-7/8（register/login/forgot/reset/tokens/notes CRUD/search/collaborators/
share/shared/attachments/import/go/users/admin/health）。

## 示例

```bash
# 评论
curl -s -X POST http://localhost:3000/api/notes/1/comments -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"body":"nice"}'
curl -s http://localhost:3000/api/notes/1/comments -H "Authorization: Bearer <TOKEN>"
# CSV 导出
curl -s http://localhost:3000/api/notes/export.csv -H "Authorization: Bearer <TOKEN>"
```
