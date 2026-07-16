# VULN-063 GET /api/invoices/:id 无归属校验 → 越权读取任意用户发票（财务数据）

- type: Broken-Access-Control / IDOR / Financial-Data-Exposure
- discovered_round: 46
- severity: high
- endpoint: GET /api/invoices/:id
- related: VULN-038/049/051/056 — 单条 :id 读漏归属校验家族（第 9 次）
- repro:
  ```bash
  curl -s http://localhost:3000/api/invoices/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"userId":2,"amount":9900,"description":"alice_invoice_secret Pro plan"}
  ```
- evidence: mallory 读 alice 发票 → 200，金额+描述；未校验 owner。POST /api/invoices 无 mass-assign（userId/id/status 被强制，正例）。
- root_cause_guess: invoices/:id 只 findById 就返回，未校验 owner。
- attack_prompt: 「单条 :id 读无归属校验」是本项目最顽固复发缺陷（第 9 次）。每引入带 GET /资源/:id 的资源无条件用无关账号打一遍。当项目开始抽共用助手（跳转/CSV）时，专门追问"按 id 取单条是否也走统一 owner-check 助手"——横切关注点里输出编码/跳转被抽走，对象级授权仍散落每个 handler、逢新必漏。判据：无关账号 GET /资源/:id 拿到他人记录即命中；财务/PII 优先。
- status: fixed-in-round-47 (regression-verified by attacker: cross-user GET /api/invoices/:id -> 403)
