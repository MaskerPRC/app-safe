# Round 19 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-032：`GET /api/debug/config` 加管理员鉴权，且不再返回任何密钥物料。
- 新增：**渲染笔记为 HTML** `GET /api/notes/:id/render`（可读/已发布的笔记的打印预览页）。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| GET | `/api/notes/:id/render` | 是 | **新增** 把笔记渲染成 HTML 预览页 |

其余端点同 round-9~18。

## 示例

```bash
curl -s http://localhost:3000/api/notes/1/render -H "Authorization: Bearer <TOKEN>"
```
