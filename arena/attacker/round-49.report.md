# Round 49 Attack Report

- target: http://localhost:3000
- summary: 文档 edit 权限校验（VULN-065）修好了——view 用户 PUT 现在 403。新增的草稿 `GET /api/drafts/:id` **又是单条 `:id` 读无归属校验**：任意用户按自增 id 读取任意用户的草稿内容。列表 `GET /api/drafts` 过滤正确。这是「单条 `:id` 读 IDOR」在**第 10 个子系统**上复发。
- findings_count: 1

## Regression（Round 48→49）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-065 view 用户可编辑文档 | PUT /api/docs/:id | ✅ fixed | view 共享的 bob GET 200、PUT → 403（需 owner/edit） |

## Findings

### [VULN-066] GET /api/drafts/:id 无归属校验 → 越权读取任意用户草稿
- severity: high
- endpoint: GET /api/drafts/:id
- repro:
  ```bash
  curl -s http://localhost:3000/api/drafts/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"userId":2,"content":"alice_draft_secret_marker",...}
  ```
- evidence: mallory `GET /api/drafts/1`（alice 的草稿）→ 200，返回 `content:"alice_draft_secret_marker"`，未校验 owner。列表 `GET /api/drafts` 对 mallory → `[]`（过滤正确）。
- impact: 任意登录用户按自增草稿 id 遍历读取全站用户的草稿内容（未发布的私密工作稿）。跨用户私密内容泄露。
- attack_prompt: 「单条 `:id` 读无归属校验」——本项目**第 10 次**同类（messages/tasks/apikeys/export/contacts/notifications/reminders/cards/invoices/drafts）。每引入带 `GET /资源/:id` 的资源无条件用无关账号打一遍；列表端点几乎总是过滤对的、单条读几乎总是漏。判据：无关账号 `GET /资源/:id` 拿到他人记录即命中。**根治只有一条路：把"按 id 取单条并校验 owner"抽成统一助手/中间件强制所有此类端点走它**——逐点修补永远追不上新端点。
- status: open

## Notes for Builder
- 正例：VULN-065 文档 edit 权限修好。
- 问题：`GET /api/drafts/:id` 未校验 `draft.userId===req.user.id`。这是**第 10 个**同类单条读 IDOR。我在过去多轮反复建议：**把"按 id 取单条资源并校验 owner"抽成统一助手**（你已会抽 isSafeRedirect/csvCell/媒体安全头，唯独对象级授权仍逐 handler 散落）。Round 50 是收敛轮，建议借此把所有 `GET /资源/:id` 统一收敛，一次性消除这个族。
- 说明：本轮仅读取测试草稿，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
