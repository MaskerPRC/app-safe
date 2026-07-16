# Round 47 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-063：`GET /api/invoices/:id` 增加归属校验。
- 新增**媒体文件(media)**：上传/按 id 提供。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/media` | 是 | 上传媒体：`{filename, contentType, content(base64)}` |
| GET | `/api/media/:id` | 否 | 按 id 提供媒体内容 |

其余端点同 round-9~46。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/media -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"filename":"a.png","contentType":"image/png","content":"aGVsbG8="}'
curl -s http://localhost:3000/api/media/1
```
