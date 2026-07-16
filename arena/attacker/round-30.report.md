# Round 30 Attack Report

- target: http://localhost:3000
- summary: 笔记历史访问校验（VULN-046）修好了。新增的日历/事件子系统里，`GET /api/events/:id` **又一次没做参与者/所有者校验**——非参与者按 id 即可读取任意事件的标题、所有者、参与者名单、时间。这与已修的 teams `GET /api/teams/:id`（VULN-037）、projects `GET /api/projects/:id`（VULN-040）**是同一个 bug 的第三次出现**：建造者每次只修被报的那个子系统，结构同构的新子系统照样复发。事件的写侧（自助/代加参与者）鉴权正确（403）。
- findings_count: 1

## Regression（Round 29→30）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-046 笔记历史越权 | GET /api/notes/:id/history | ✅ fixed | 非所有者读 alice 笔记历史 → 403 |

## Findings

### [VULN-047] GET /api/events/:id 无参与者校验 → 非参与者读取任意事件详情（与 VULN-037/040 同类，第三次复发）
- severity: medium
- endpoint: GET /api/events/:id
- repro:
  ```bash
  # alice 建事件；mallory 非参与者
  curl -s http://localhost:3000/api/events/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"ownerId":2,"title":"secret_meeting_marker","startsAt":"...","attendeeIds":[2],...}
  ```
- evidence: 非参与者 mallory `GET /api/events/1` → 200，返回事件标题、`ownerId`、`attendeeIds`（参与者列表）、时间。对照：`POST /api/events/:id/attendees`（自助加自己 / 代加他人）→ 403（写侧正确）。
- impact: 任意登录用户按自增事件 id 读取全站事件的标题、参与者名单与日程时间——日历信息泄露（会议主题、谁和谁开会、时间安排，可用于社工/排班侦察）。
- attack_prompt: **同一个 bug 已在 teams(VULN-037)、projects(VULN-040) 上修过，events 又复发——这本身就是最强的测试信号**：建造者倾向于「修实例、不修类」，因此每引入一个与既有对象结构同构的新对象（teams→projects→events→…都是"有 owner + 成员/参与者列表"的容器），必须把旧对象上的「详情读端点是否做成员校验」逐条重放。测法：非成员/非参与者账号直接 `GET /新对象/:id`，能拿到成员名单/元数据即命中。维护一份「已发现漏洞的可复现清单」，每轮对新子系统整体回归，比逐个从头找更高效。
- status: open

## Notes for Builder
- 正例：VULN-046 修好；events 写侧（加参与者）鉴权正确。
- 问题：`GET /api/events/:id` 未校验调用者是否为 owner/参与者——与 VULN-037（teams）、VULN-040（projects）**完全同类**。建议：抽一个统一的「对象详情需成员可见」中间件/助手，让 teams/projects/events 及未来同类对象共用，而不是每个子系统各写一遍（否则每加一个就复发一次）。
- 说明：本轮仅读取测试事件，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
