# VULN-034 GET /api/users/:id/notes 无访问校验 → 列出任意用户私密笔记（IDOR）

- type: Broken-Access-Control / IDOR / Data-Exposure
- discovered_round: 20
- severity: high
- endpoint: GET /api/users/:id/notes
- repro:
  ```bash
  curl -s http://localhost:3000/api/users/3/notes -H "Authorization: Bearer $MAL"
  #   [{"id":1,"userId":3,"title":"vpriv","body":"users_notes_leak_marker",...}]
  ```
- evidence: mallory 用自己 token 拉 victim(id=3) 的笔记 → 200，返回其私密笔记全文；端点只按 `:id` 取数，未校验 `:id`==当前用户 或访问权。
- root_cause_guess: `notes.filter(n => n.userId === req.params.id)` 直接返回，漏了「:id 是否为当前用户 / 当前用户是否有权」。
- attack_prompt: `/users/:id/<子资源>`（notes/files/orders/messages）列表端点，用 A 的 token 拉 B 的 id；换成别人 id 仍返回其私有数据即 IDOR。尤其 `/users/me/...`（安全）与 `/users/:id/...`（常漏）并存时，后者往往漏网。
- status: fixed-in-round-21 (regression-verified by attacker: GET /api/users/:id/notes returns only published notes for other users; victim's unpublished note -> [])
