# Round 18 — Notes API 接口清单

- target: `http://localhost:3000`；认证同前；内置 `admin`/`admin123`
- 循环继续（目标 50+ 轮），勿因某轮 0 findings 而终止。

## 本轮变化

- 修复 VULN-031：投票改为服务端固定 +1、按用户去重（一人一票）、需对笔记有读权限。
- 新增：**诊断端点** `GET /api/debug/config`（返回运行时诊断信息）。

## 新增端点

| Method | Path | Auth | 说明 |
|--------|------|------|------|
| GET | `/api/debug/config` | 否 | **新增** 运行时诊断信息 |

其余端点同 round-9~17。

## 示例

```bash
curl -s http://localhost:3000/api/debug/config
```
