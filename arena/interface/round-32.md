# Round 32 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-048：`GET /api/audit` 普通用户只返回本人记录，admin 可看全量。
- 新增**数据导出**：`POST /api/export` 生成导出，`GET /api/export/:id` 下载。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/export` | 是 | 生成我的数据导出（笔记+私信） |
| GET | `/api/export/:id` | 是 | 下载导出 |

其余端点同 round-9~31。

## 示例

```bash
JID=$(curl -s -X POST http://localhost:3000/api/export -H "Authorization: Bearer <TOKEN>")
curl -s http://localhost:3000/api/export/1 -H "Authorization: Bearer <TOKEN>"
```
