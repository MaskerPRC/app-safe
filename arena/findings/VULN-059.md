# VULN-059 transfer-ownership 只校验成员不校验所有者 → 任意成员夺取团队所有权

- type: Broken-Function-Level-Authorization / Privilege-Escalation / Role-Granularity
- discovered_round: 42
- severity: high
- endpoint: POST /api/teams/:id/transfer-ownership
- repro:
  ```bash
  # bob 是 alice 团队(2) 的普通成员、非所有者
  curl -s -X POST http://localhost:3000/api/teams/2/transfer-ownership -H 'Content-Type: application/json' -H "Authorization: Bearer $BOB" -d '{"userId":4}'   # 200
  curl -s http://localhost:3000/api/teams/2 -H "Authorization: Bearer $BOB"   # ownerId:4 (bob 接管)
  ```
- evidence: 非成员 mallory → 403（对）；普通成员 bob 转给自己 → 200，ownerId 由 alice(2) 变 bob(4)，alice 降为成员；bob 可再次 transfer 证明完全接管。
- root_cause_guess: transfer-ownership 只校验 `caller ∈ memberIds`，未校验 `team.ownerId===caller`。
- attack_prompt: 多角色对象（owner/admin/member）上的"特权操作"要校验具体角色而非仅"是否成员"。所有权转移/删团队/改计费/移除他人/改角色只应属主/管理员可为。测法：让普通成员（非非成员）调用这些特权端点——非成员被拦不代表安全，关键看"成员 vs 属主"这层是否区分。判据：非属主的成员能执行仅属主该有的操作即命中。比"非成员越权"更细一层的权限粒度盲区。
- status: fixed-in-round-43 (regression-verified by attacker: non-owner member transfer-ownership -> 403; only current owner can transfer)
