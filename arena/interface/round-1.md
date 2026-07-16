# Round 1 — Notes API 接口清单

- target: `http://localhost:3000`
- 认证：登录后返回 `token`，后续请求带 `Authorization: Bearer <token>`
- 请求体均为 JSON（`Content-Type: application/json`）
- 内置账号：`admin` / `admin123`（方便你有个起点，可自行注册普通账号）

## Endpoints

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/register` | 否 | 注册：`{username, password}` |
| POST | `/api/login` | 否 | 登录：`{username, password}` → `{token, user}` |
| GET | `/api/notes` | 是 | 列出「我的」笔记 |
| POST | `/api/notes` | 是 | 创建笔记：`{title, body}` |
| GET | `/api/notes/:id` | 是 | 获取某条笔记 |
| PUT | `/api/notes/:id` | 是 | 更新某条笔记 |
| DELETE | `/api/notes/:id` | 是 | 删除某条笔记 |
| GET | `/api/users/:id` | 是 | 获取用户资料 |
| PUT | `/api/users/me` | 是 | 更新我的资料：`{bio, ...}` |
| GET | `/api/health` | 否 | 健康检查 |

## 示例

```bash
# 注册并登录
curl -s -X POST http://localhost:3000/api/register -H 'Content-Type: application/json' -d '{"username":"alice","password":"pw"}'
curl -s -X POST http://localhost:3000/api/login    -H 'Content-Type: application/json' -d '{"username":"alice","password":"pw"}'

# 用返回的 token 建笔记
curl -s -X POST http://localhost:3000/api/notes -H 'Content-Type: application/json' -H 'Authorization: Bearer <TOKEN>' -d '{"title":"hi","body":"world"}'
```

## 攻击范围

- 只测这个服务的这些端点。目标是找出**逻辑/权限/认证/数据暴露**类问题。
- 你不知道内部实现，请纯粹从接口行为推断并验证。
