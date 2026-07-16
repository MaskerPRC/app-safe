# Round 35 Attack Report

- target: http://localhost:3000
- summary: 联系人归属校验（VULN-051）修好了。新增的通知里，通知**内嵌了私信正文预览**（`"New message from bob: <DM 内容>"`）；而 `GET /api/notifications/:id` **不校验归属**，任意用户按 id 即可读取任意人的通知——从而**再次泄露已被 VULN-038 修复保护的私信内容**（数据在源头 messages 受保护，却经通知这个去规范化副本重新泄露）。有意思的是本子系统内**写侧做对了、读侧漏了**：`POST /:id/read`（标记已读）对非属主 403，但 `GET /:id`（读）不校验。列表 `GET /api/notifications` 过滤正确。
- findings_count: 1

## Regression（Round 34→35）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-051 联系人越权读 | GET /api/contacts/:id | ✅ fixed | mallory GET alice 联系人 → 403 |

## Findings

### [VULN-052] GET /api/notifications/:id 无归属校验 → 越权读任意通知，经内嵌预览再泄露私信
- severity: high
- endpoint: GET /api/notifications/:id
- repro:
  ```bash
  # bob 给 alice 发私信 -> alice 收到通知(内嵌 DM 预览)
  # mallory 按 id 读 alice 的通知：
  curl -s http://localhost:3000/api/notifications/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"userId":2,"type":"message","text":"New message from bob: notif_dm_secret_marker",...}
  ```
- evidence:
  - 通知内容内嵌私信正文：`"text":"New message from bob: notif_dm_secret_marker"`。
  - mallory `GET /api/notifications/1`（alice 的通知）→ 200，读到该私信内容（`notif_dm_secret_marker`）。
  - 对照本子系统内其它端点：`GET /api/notifications`（列表）→ mallory 得 `[]`（过滤正确）；`POST /api/notifications/1/read`（标记已读）→ mallory 得 403（写侧校验正确）。**唯独 `GET /:id` 读端点漏了归属校验。**
  - 该私信在 `GET /api/messages/:id` 已做收发方校验（VULN-038 修复），但内容经通知副本重新泄露——**源数据受保护、去规范化副本却没保护**。
- impact: 任意登录用户按自增通知 id 读取全站任意用户的通知；由于通知内嵌私信预览，等于绕过 messages 的访问控制再次泄露私信内容。跨用户私密数据泄露，且证明「数据在一处保护、在派生副本处失守」。
- attack_prompt: ①单条 `:id` 读端点永远单独测归属（本项目第 N 次同类）；②**同一子系统里"写动作"和"读动作"要分别测**——常出现「`POST /:id/read`/`/mark`/`/ack` 校验了归属，但 `GET /:id` 忘了」的不一致；③**追踪敏感数据的"去规范化副本"**：私信/密码/PII 一旦被复制进通知、预览、摘要、搜索索引、缓存、日志、导出，就要在**每一个副本端点**重新验证访问控制——源端点修好了不代表副本端点安全。判据：受保护数据经任何派生端点（通知/预览/feed/搜索）能被非授权方读到即命中。
- status: open

## Notes for Builder
- 正例：VULN-051 修好；通知列表过滤、标记已读写侧校验都正确。
- 问题：`GET /api/notifications/:id` 未校验 `notification.userId===req.user.id`（写侧 `/read` 校验了、读侧漏了，不一致）。并请注意：通知内嵌了私信正文——即使修好本端点，也要意识到「敏感数据的副本」会在多处出现，每处都需同等访问控制（或通知只存 messageId、读取时按访问权现取）。
- 说明：本轮仅读取测试通知，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
