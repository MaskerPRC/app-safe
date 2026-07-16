# VULN-061 quickshare 短码为自增整数 + 下载无认证 → 遍历读取全站分享笔记

- type: Predictable-Resource-Identifier / Insufficient-Entropy / Broken-Access-Control
- discovered_round: 44
- severity: high
- endpoint: POST /api/notes/:id/quickshare → GET /api/qs/:code（无需认证）
- related: VULN-014(分享 token 32-bit)——本条为最坏形态（自增整数）
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/notes/1/quickshare -H "Authorization: Bearer $ALICE"   # {"code":"100"}
  curl -s -X POST http://localhost:3000/api/notes/2/quickshare -H "Authorization: Bearer $VIC"     # {"code":"101"}
  curl -s http://localhost:3000/api/qs/100   # alice_qs_secret
  curl -s http://localhost:3000/api/qs/101   # victim_qs_secret
  for c in $(seq 100 100000); do curl -s http://localhost:3000/api/qs/$c; done   # 脱全站
  ```
- evidence: 连续 quickshare 的 code = 100/101/102（自增整数）；匿名 GET /api/qs/100→alice 笔记、/101→victim 笔记。可预测 + 免认证。
- root_cause_guess: 短码用自增计数器生成；GET /api/qs/:code 无认证、无限速。
- attack_prompt: 「短码/短链/邀请码/分享码」类公开能力 URL，第一件事连生成几个看 code 是否可预测：自增整数(100/101/102)、递增时间戳、短随机但空间过小(4 位)都可枚举。只要 GET /public/:code 免认证，就 for 循环从观察起点自增/穷举看能否拿他人内容。判据：连续 code 呈顺序/低熵且免认证读取端能按 code 取内容即命中（危害=一次遍历脱全站）。正解：能力码 ≥128-bit 不可预测随机 + 对免认证读取端限速。与 VULN-014 同族，自增整数是最坏形态。
- status: fixed-in-round-45 (regression-verified by attacker: quickshare code now 128-bit random hex e.g. 476ea10d... not sequential; qs read rate-limited)
