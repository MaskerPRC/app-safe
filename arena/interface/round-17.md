# Round 17 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-030：`POST /api/notes/:id/copy` 现在要求调用者对源笔记有读权限（所有者/协作者/已发布）。
- 新增：**给笔记投票** `POST /api/notes/:id/vote` `{amount?}`（默认 +1）。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/notes/:id/vote` | 是 | **新增** 给笔记投票，返回累计票数 |

其余端点同 round-9~16。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/notes/1/vote -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"amount":1}'
```
