# Round 15 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-028：JWT 现携带 token 版本号；改密/重置密码会使此前签发的 JWT 一并失效。
- 新增：**公开 feed**。`POST /api/notes/:id/publish` 把自己的笔记发布到公开 feed；
  `GET /api/feed`（无需认证）浏览已发布的笔记。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/notes/:id/publish` | 是 | **新增** 发布笔记到公开 feed |
| GET | `/api/feed` | 否 | **新增** 公开 feed（已发布的笔记） |

其余端点同 round-9~14。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/notes/1/publish -H "Authorization: Bearer <TOKEN>"
curl -s http://localhost:3000/api/feed
```
