# Round 45 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-061：quickshare 短码改为 128-bit 随机；`GET /api/qs/:code` 加速率限制。
- 新增 **OAuth 风格回调**：`GET /api/connect/callback`。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| GET | `/api/connect/callback?returnTo=` | 否 | 第三方连接回调，完成后跳回 `returnTo` |

其余端点同 round-9~44。

## 示例

```bash
curl -s -i "http://localhost:3000/api/connect/callback?returnTo=/dashboard"
```
