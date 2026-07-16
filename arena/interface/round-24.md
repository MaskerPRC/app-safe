# Round 24 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-039（task 扁平端点加成员校验 + 字段白名单）、VULN-040（project 详情加成员校验）。
- 新增**API 密钥**管理。签发的密钥可用作 `Authorization: Bearer <key>` 认证。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/apikeys` | 是 | 生成 API 密钥：`{name}` |
| GET | `/api/apikeys` | 是 | 列出我的密钥 |
| GET | `/api/apikeys/:id` | 是 | 获取某个密钥 |
| DELETE | `/api/apikeys/:id` | 是 | 吊销某个密钥 |

其余端点同 round-9~23。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/apikeys -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"name":"ci"}'
# 之后可用该 key 认证：
curl -s http://localhost:3000/api/notes -H "Authorization: Bearer ak_xxxx"
```
