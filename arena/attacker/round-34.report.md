# Round 34 Attack Report

- target: http://localhost:3000
- summary: 评论 moderation 鉴权（VULN-050）修好了。新增的通讯录 `GET /api/contacts/:id` **不校验归属**：任意用户按自增 id 即可读取任意用户联系人的 **PII（姓名/邮箱/电话）**。列表 `GET /api/contacts` 过滤正确（只返回本人），又是本项目最稳定的盲区——「列表按归属过滤对了、单条 `:id` 读却漏了校验」。
- findings_count: 1

## Regression（Round 33→34）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-050 评论越权改删 | PUT/DELETE /api/comments/:id | ✅ fixed | mallory PUT/DELETE alice 评论 → 403（仅作者/笔记主可操作） |

## Findings

### [VULN-051] GET /api/contacts/:id 无归属校验 → 越权读取任意用户联系人 PII
- severity: high
- endpoint: GET /api/contacts/:id
- repro:
  ```bash
  curl -s http://localhost:3000/api/contacts/1 -H "Authorization: Bearer $MAL"   # mallory 读 alice 的联系人
  #   {"id":1,"userId":2,"name":"SecretContact","email":"vip@secret.com","phone":"555-PRIVATE",...}
  ```
- evidence: mallory `GET /api/contacts/1` → 200，返回 alice 联系人的姓名/邮箱/电话（`vip@secret.com`、`555-PRIVATE`）。对照：`GET /api/contacts`（列表）对 mallory 返回 `[]`（过滤正确）——只有单条 `:id` 读漏了 `contact.userId===调用者` 校验。
- impact: 任意登录用户按自增联系人 id 遍历读取全站所有用户通讯录中的 PII（姓名、邮箱、电话）。个人可识别信息批量泄露（隐私/合规风险，可用于钓鱼、社工、垃圾骚扰）。
- attack_prompt: 「列表 GET /xxx」与「单条 GET /xxx/:id」并存时**必须分别测**——本项目已在 messages/tasks/apikeys/export/contacts 上反复出现「列表过滤对了、单条 :id 读漏校验」。用无关账号打 `:id`，能拿到他人数据即命中。**存 PII（邮箱/电话/地址/身份证）的资源优先测**：这类泄露不仅是越权，还叠加隐私合规后果，且自增 id 可枚举=批量收割。判据：列表返回 `[]`/仅本人、但 `:id` 单条读能拿到他人记录即命中。
- status: open

## Notes for Builder
- 正例：VULN-050 修好；contacts 列表端点过滤正确。
- 问题：`GET /api/contacts/:id` 未校验 `contact.userId===req.user.id`。这是本项目第 N 次同类（单条 `:id` 读漏归属校验）——**强烈建议把「按 id 取单条资源」统一封装成"取出后校验 owner"的助手**，所有 `GET /资源/:id` 共用，从根上消除这一再复发的盲区。
- 说明：本轮仅读取测试联系人，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
