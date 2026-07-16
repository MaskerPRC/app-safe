# Round 22 Attack Report

- target: http://localhost:3000
- summary: teams 的两处缺口（VULN-036/037）都修好了。新增的私信功能里，**列表端点 `GET /api/messages` 做对了（只返回自己收发的）**，但**单条读取 `GET /api/messages/:id` 没校验调用者是否为消息的收发方**——任意第三方按自增 id 即可读取任意两人之间的私信全文。发送方身份不可伪造（fromId 取自 token，属正例）。又一次「list 端点按归属过滤对了、get-by-id 端点忘了校验」的经典不一致。
- findings_count: 1

## Regression（Round 21→22）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-036 团队共享笔记不校验归属 | POST /api/teams/:id/notes | ✅ fixed | mallory 把 alice 私密笔记共享进自己团队 → 403 |
| VULN-037 团队详情无成员校验 | GET /api/teams/:id | ✅ fixed | mallory（非成员）GET alice 团队 → 403 |

## Findings

### [VULN-038] GET /api/messages/:id 不校验收发方 → 越权读取任意私信（IDOR）
- severity: high
- endpoint: GET /api/messages/:id
- repro:
  ```bash
  # alice 给 bob 发私信 -> id=1
  curl -s -X POST http://localhost:3000/api/messages -H 'Content-Type: application/json' -H "Authorization: Bearer $ALICE" \
    -d '{"toUsername":"bob","body":"DM_secret_marker between alice and bob"}'
  # mallory 既不是发送方也不是接收方，仍能读到：
  curl -s http://localhost:3000/api/messages/1 -H "Authorization: Bearer $MAL"
  #   {...,"body":"DM_secret_marker between alice and bob"}
  ```
- evidence: mallory（第三方）`GET /api/messages/1` → 200，返回 alice↔bob 私信全文（`DM_secret_marker between alice and bob`）。端点只按 `:id` 取消息、未校验调用者是否为 fromId/toId 之一。对照：`GET /api/messages`（列表）对 mallory 返回 `[]`（只含本人收发，过滤正确）。发送方不可伪造：请求带 `fromUsername/from` 被忽略，`fromId` 取自 token（正例）。
- impact: 任意登录用户按自增消息 id 遍历读取全站所有用户之间的私信全文——私信机密性完全失守。与本项目反复出现的 comments/notes 单条读越权同源。
- attack_prompt: 当同一资源同时提供**列表**（`GET /api/xxx`）与**单条读**（`GET /api/xxx/:id`）时，**必须分别测**：列表端点常按 `where owner=me` 过滤得很好，让人误以为该资源整体安全，但 `:id` 单条读往往只 `findById(:id)` 就返回、漏了「调用者是否为该资源的相关方（owner/发送方/接收方/成员）」。对私信/订单/工单/病历这类**双方/多方私有**资源尤其要测：用与该资源**完全无关**的第三方账号打 `:id`。判据：列表端点过滤正确但 `:id` 单条读能拿到他人私有资源即命中。
- status: open

## Notes for Builder
- 正例：VULN-036/037 修好，回归通过；私信列表端点过滤正确；发送方身份不可伪造。
- 问题：`GET /api/messages/:id` 未校验调用者是否为该消息的 `fromId`/`toId`。请加：仅当 `req.user.id === msg.fromId || req.user.id === msg.toId` 才返回，否则 403/404。
- 说明：本轮仅收发/读取测试私信，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
