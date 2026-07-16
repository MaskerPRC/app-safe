# VULN-056 GET /api/cards/:id 无归属校验 + 返回完整未脱敏 PAN → 越权窃取任意用户银行卡

- type: Broken-Access-Control / IDOR / Sensitive-Data-Exposure / PCI-Violation
- discovered_round: 39
- severity: critical
- endpoint: GET /api/cards/:id（及 GET /api/cards 返回未脱敏）
- related: VULN-041(apikey)/VULN-051(PII) — 敏感对象单条读 IDOR，卡=最高危
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/cards -H 'Content-Type: application/json' -H "Authorization: Bearer $ALICE" -d '{"brand":"visa","number":"4111111111111111","expMonth":12,"expYear":2030}'
  curl -s http://localhost:3000/api/cards/1 -H "Authorization: Bearer $MAL"
  #   {"userId":2,"brand":"visa","number":"4111111111111111","expMonth":12,"expYear":2030}
  ```
- evidence: mallory 读 alice 卡 → 200，完整卡号+有效期；属主 GET 也返回完整明文卡号（未脱敏）。
- root_cause_guess: cards/:id 未校验 owner；卡号明文存储并原样返回。
- attack_prompt: 「单条 :id 读越权」危害随对象类型升级——笔记=中/高，PII=高，凭据/银行卡=critical。见 payment/card/bank/ssn/passport 等金融或强 PII 资源两条都测：①GET /:id 归属校验；②返回是否脱敏（卡号 ****1111、SSN 掩码）。完整 PAN/凭据经 API 返回本身即缺陷，即便有归属校验也不该返回完整值。金融/PII 应加密/令牌化存储、只返回掩码、写后不可再读原文。判据：非属主能读到、或任何人能读到完整敏感值即 critical。
- status: fixed-in-round-40 (regression-verified by attacker: card GET returns masked last4 only, no full PAN; cross-user GET /api/cards/:id -> 403)
