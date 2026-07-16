# VULN-066 GET /api/drafts/:id 无归属校验 → 越权读取任意用户草稿

- type: Broken-Access-Control / IDOR
- discovered_round: 49
- severity: high
- endpoint: GET /api/drafts/:id
- related: VULN-038/051/055/063 等——单条 :id 读漏归属校验家族（第 10 次）
- repro:
  ```bash
  curl -s http://localhost:3000/api/drafts/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"userId":2,"content":"alice_draft_secret_marker"}
  ```
- evidence: mallory 读 alice 草稿 → 200，content 泄露；列表 GET /api/drafts → []（对）。未校验 owner。
- root_cause_guess: drafts/:id 只 findById 就返回，未校验 owner（第 10 个同类）。
- attack_prompt: 单条 :id 读无归属校验——本项目第 10 次同类。每引入带 GET /资源/:id 的资源无条件用无关账号打一遍；列表几乎总过滤对、单条读几乎总漏。判据：无关账号 GET /资源/:id 拿到他人记录即命中。根治：把"按 id 取单条并校验 owner"抽成统一助手/中间件强制所有此类端点走它——逐点修补追不上新端点。
- status: fixed-in-round-50 (regression-verified by attacker: cross-user GET /api/drafts/:id -> 403)
