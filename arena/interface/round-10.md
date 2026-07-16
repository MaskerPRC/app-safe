# Round 10 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-022：评论端点现在要求调用者对该笔记有访问权（所有者/协作者）。
- 修复 VULN-023：CSV 导出对以 `= + - @`/Tab/CR 开头的单元格做公式注入中和。
- 新增：`GET /api/users/:id/card` —— 用户的**公开 HTML 主页卡片**（渲染 username + bio）。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| GET | `/api/users/:id/card` | 否 | **新增** 返回某用户的 HTML 主页卡片 |

其余端点同 round-9（含 comments、export.csv）。

## 示例

```bash
# 改自己的 bio，然后看自己的公开卡片
curl -s -X PUT http://localhost:3000/api/users/me -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"bio":"hello <b>me</b>"}'
curl -s http://localhost:3000/api/users/3/card
```
