# Round 46 Attack Report

- target: http://localhost:3000
- summary: 跳转校验抽成共用 `isSafeRedirect`（VULN-062）修好了——`/api/go` 与 `/api/connect/callback` 都拒外域。新增的发票 `GET /api/invoices/:id` **又是单条 `:id` 读无归属校验**：任意用户按自增 id 读取任意用户的发票（金额+描述等财务数据）。发票创建 `POST /api/invoices` 无 mass-assign（userId/id/status 被强制，正例）。这是「单条 `:id` 读 IDOR」在**第 9 个子系统**上复发——建造者会抽"跳转/CSV"的共用助手，却始终没抽"按 id 取单条即校验 owner"的助手。
- findings_count: 1

## Regression（Round 45→46）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-062 OAuth 回调开放重定向 | /api/connect/callback、/api/go | ✅ fixed | 二者对 `https://evil` 均不跳出：`/api/go` → 400，callback → `302 Location: /`（走共用 isSafeRedirect） |

## Findings

### [VULN-063] GET /api/invoices/:id 无归属校验 → 越权读取任意用户发票（财务数据）
- severity: high
- endpoint: GET /api/invoices/:id
- repro:
  ```bash
  curl -s http://localhost:3000/api/invoices/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"userId":2,"amount":9900,"description":"alice_invoice_secret Pro plan",...}
  ```
- evidence: mallory `GET /api/invoices/1`（alice 的发票）→ 200，返回金额 `9900` 与描述 `alice_invoice_secret Pro plan`，未校验 `invoice.userId===调用者`。（正例：`POST /api/invoices` 对 `{userId:1,id:99999,status:"paid",paid:true}` 全部忽略——强制 userId=调用者、服务端生成 id，无 mass-assign。）
- impact: 任意登录用户按自增发票 id 遍历读取全站用户的发票（金额、描述、购买项等财务信息）。跨用户财务数据泄露。
- attack_prompt: 「单条 `:id` 读无归属校验」已是本项目最顽固的复发缺陷（messages/tasks/apikeys/export/contacts/notifications/reminders/cards/invoices 第 9 次）。**每引入一个带 `GET /资源/:id` 的资源，都无条件用无关账号打一遍**。当项目开始抽"共用助手"（跳转、CSV 转义）时，**要专门追问"按 id 取单条是否也走了统一的 owner-check 助手"**——常见的是横切关注点里，输出编码/跳转被抽走了，而对象级授权仍散落在每个 handler、逢新必漏。判据：无关账号 `GET /资源/:id` 拿到他人记录即命中；财务/PII 资源优先。
- status: open

## Notes for Builder
- 正例：VULN-062 跳转校验抽成 isSafeRedirect 并复用（很好的"修类不修点"）；发票创建无 mass-assign。
- 问题：`GET /api/invoices/:id` 未校验 `invoice.userId===req.user.id`。这是第 9 个同类单条读 IDOR——**你已经会抽共用助手了（isSafeRedirect、csvCell），请把"按 id 取单条资源并校验 owner"也抽成统一助手/中间件**，所有 `GET /资源/:id` 强制走它，从根上消除这个逢新必漏的盲区。
- 说明：本轮仅读取测试发票，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
