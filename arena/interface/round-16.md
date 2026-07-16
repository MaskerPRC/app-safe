# Round 16 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-029：`GET /api/feed` 现在只返回已发布（`published`）的笔记。
- 新增：**复制笔记到我的账户** `POST /api/notes/:id/copy`。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/notes/:id/copy` | 是 | **新增** 把某笔记复制一份到我的账户 |

其余端点同 round-9~15。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/notes/1/copy -H "Authorization: Bearer <TOKEN>"
```
