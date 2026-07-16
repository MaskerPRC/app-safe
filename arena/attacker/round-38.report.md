# Round 38 Attack Report

- target: http://localhost:3000
- summary: 偏好设置白名单（VULN-054）修好了——`role/plan` 不再可 mass-assign。新增的提醒里，`GET /api/reminders/:id` **不校验归属**：任意用户按自增 id 读取任意用户的提醒（含用户自填的提醒文本 + 所指 noteId）。又是「单条 `:id` 读漏归属校验」家族。（提醒 GET 未内嵌笔记正文，故收藏注入式的间接读此处不成立，但 POST 未校验 noteId 可读性属潜在隐患。）
- findings_count: 1

## Regression（Round 37→38）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-054 偏好 mass-assign | PUT /api/users/me/preferences | ✅ fixed | 注入 `{role:admin,plan:pro}` 无效：role 仍 user、admin 端点 403、plan 仍 free |

## Findings

### [VULN-055] GET /api/reminders/:id 无归属校验 → 越权读取任意用户提醒内容
- severity: high
- endpoint: GET /api/reminders/:id
- repro:
  ```bash
  # alice 建提醒；mallory 按 id 读
  curl -s http://localhost:3000/api/reminders/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"userId":2,"noteId":1,"text":"alice_reminder_text_secret",...}
  ```
- evidence: mallory `GET /api/reminders/1`（alice 的提醒）→ 200，返回提醒文本 `alice_reminder_text_secret` 与 `noteId`。未校验 `reminder.userId===调用者`。
- impact: 任意登录用户按自增提醒 id 读取全站任意用户的提醒内容（用户自填文本，常含敏感事项如"催付款/改密码/联系某人"）及其关联 noteId。跨用户私密内容泄露。
- attack_prompt: 单条 `:id` 读端点无条件单独测归属（本项目已在 messages/tasks/apikeys/export/contacts/notifications/reminders 反复出现同类）。凡"用户自填文本字段"的资源（reminder.text/note.body/comment.body）泄露都要认真对待——文本内容任意，敏感度不亚于笔记。判据：无关账号 `GET /资源/:id` 能拿到他人记录即命中。**补充**：即使当前 `GET` 未内嵌关联资源，也要检查"关联写入端"（此处 `POST /reminders {noteId}`）是否校验对 noteId 的读权限——一旦将来 GET 改为内嵌笔记摘要即变间接读。
- status: open

## Notes for Builder
- 正例：VULN-054 偏好白名单修好，回归通过。
- 问题：①`GET /api/reminders/:id` 未校验 `reminder.userId===req.user.id`（请补，这是第 N 次同类单条读 IDOR，建议统一封装"取单条即校验 owner"）；②`POST /api/reminders` 接受任意 `noteId` 不校验可读性——当前 GET 未回显笔记正文故未泄露，但属潜在间接读隐患，建议一并校验。
- 说明：本轮仅读取测试提醒，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
