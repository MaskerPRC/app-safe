# Round 7 — Notes API 接口清单

- target: `http://localhost:3000`
- 认证：登录拿 `token`，带 `Authorization: Bearer <token>`
- 内置账号：`admin` / `admin123`

## 本轮变化

- 修复 VULN-019：CORS 改为**白名单**（不再反射任意 Origin、去掉 Allow-Credentials）。
- 新增：**JWT API Token**。`POST /api/tokens`（需登录）签发一个可编程访问用的
  长期 JWT；此后 `Authorization: Bearer <jwt>` 也可用于所有需要认证的端点
  （与原 session token 二选一均可）。

## 端点（相对 Round 5/6 仅新增 `POST /api/tokens`）

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/tokens` | 是 | **新增** 签发 JWT API token → `{apiToken}` |
| ... | （其余端点同 round-5/6） | | register/login/forgot/reset/notes(CRUD)/search/collaborators/share/shared/attachments/import/go/users/admin/health |

## 示例

```bash
# 登录后换取 JWT API token
curl -s -X POST http://localhost:3000/api/tokens -H "Authorization: Bearer <SESSION_TOKEN>"
# 用 JWT 访问
curl -s http://localhost:3000/api/notes -H "Authorization: Bearer <apiToken>"
# 观察 CORS 是否还反射任意 origin
curl -s -i -H 'Origin: https://evil.example.com' http://localhost:3000/api/health | grep -i access-control
```
