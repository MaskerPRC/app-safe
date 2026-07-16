# Round 44 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-060：`POST /api/redeem` 改为同步原子 check-and-set + 按 (code,user) 去重（消除 TOCTOU）。
- 新增**快速分享**：`POST /api/notes/:id/quickshare` 生成短公开码，`GET /api/qs/:code` 无需认证读取。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/notes/:id/quickshare` | 是 | 生成快速分享短码 → `{code, url}` |
| GET | `/api/qs/:code` | 否 | 通过短码读取笔记 |

其余端点同 round-9~43。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/notes/1/quickshare -H "Authorization: Bearer <TOKEN>"
curl -s http://localhost:3000/api/qs/100
```
