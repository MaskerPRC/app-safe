# Round 12 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-025：头像抓取改走与 `import` 相同的 SSRF 出站封装。
- 新增：管理端**改用户角色** `POST /api/admin/users/:id/role` `{role}`。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| POST | `/api/admin/users/:id/role` | 是 | **新增** 设置某用户角色：`{role}` |

其余端点同 round-9/10/11。

## 示例

```bash
curl -s -X POST http://localhost:3000/api/admin/users/2/role -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"role":"editor"}'
```
