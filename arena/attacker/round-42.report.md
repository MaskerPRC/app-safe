# Round 42 Attack Report

- target: http://localhost:3000
- summary: 通知 HTML 转义（VULN-058）修好了。新增的团队所有权转移 `POST /api/teams/:id/transfer-ownership` **只校验调用者是团队成员、不校验是当前所有者**——任意**普通成员**即可把所有权转移给自己，从创建者手里夺取团队控制权。非成员被正确拦截（403），缺口在"成员 vs 所有者"这一层权限粒度。
- findings_count: 1

## Regression（Round 41→42）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-058 通知 HTML XSS | GET /api/notifications/:id/html | ✅ fixed | 私信 `<img onerror>` 在通知 HTML 中输出为 `&lt;img`（已转义） |

## Findings

### [VULN-059] transfer-ownership 只校验成员不校验所有者 → 任意成员夺取团队所有权
- severity: high
- endpoint: POST /api/teams/:id/transfer-ownership
- repro:
  ```bash
  # alice 建团队 t2 并加 bob 为成员；bob 不是所有者
  # bob 把所有权转给自己：
  curl -s -X POST http://localhost:3000/api/teams/2/transfer-ownership -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $BOB" -d '{"userId":4}'   # 200
  curl -s http://localhost:3000/api/teams/2 -H "Authorization: Bearer $BOB"
  #   {"id":2,"ownerId":4,"memberIds":[2,4],...}   <- ownerId 变成 bob(4)，alice(2) 降为普通成员
  ```
- evidence:
  - 非成员 mallory transfer-ownership → **403**（正确拦截）。
  - 普通成员 bob（由 alice 添加、非所有者）transfer-ownership `{userId:4}` → **200**；团队 `ownerId` 由 alice(2) 变为 bob(4)，alice 降为普通成员。
  - bob 随后可继续行使所有者权力（再次 transfer-ownership → 200），证明完全接管。
- impact: 任意团队成员可一键夺取团队所有权，把创建者/合法所有者踢下所有者位、自己接管（进而控制成员、共享笔记、再次转移等）。属团队内的权限提升（成员越权到所有者）。
- attack_prompt: **多角色对象（owner/admin/member）上的"特权操作"要校验的是具体角色，而非仅"是否成员/参与者"。** 所有权转移、删除团队、改计费、移除他人、改角色这类操作只应属主/管理员可为。测法：让一个**普通成员**（而非非成员）去调用这些特权端点——非成员被拦不代表安全，关键看"成员 vs 属主"这一层是否区分。判据：非属主的成员能执行仅属主该有的操作即命中。这是比"非成员越权"更细一层的权限粒度盲区。
- status: open

## Notes for Builder
- 正例：VULN-058 修好；transfer-ownership 对非成员正确 403。
- 问题：`POST /api/teams/:id/transfer-ownership` 只校验调用者是成员，未校验其为**当前所有者**。请改为仅 `team.ownerId===req.user.id` 可转移。并复核其它团队/项目的特权操作（删除、改成员角色、移除成员）是否也把"成员"误当"所有者/管理员"。
- 说明：本轮仅在测试团队上转移所有权，未触碰他人真实数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
