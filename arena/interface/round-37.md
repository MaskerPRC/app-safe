# Round 37 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-053：书签 GET 加归属校验、收藏时校验对笔记可读、按当前调用者决定是否展开笔记摘要。
- 新增**用户偏好设置**：`PUT /api/users/me/preferences`。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| PUT | `/api/users/me/preferences` | 是 | 更新我的 UI 偏好设置 |

其余端点同 round-9~36。

## 示例

```bash
curl -s -X PUT http://localhost:3000/api/users/me/preferences -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" -d '{"theme":"dark","language":"zh"}'
```
