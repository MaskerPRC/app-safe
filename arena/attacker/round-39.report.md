# Round 39 Attack Report

- target: http://localhost:3000
- summary: 提醒归属校验（VULN-055）修好了。新增的支付卡子系统里，`GET /api/cards/:id` **既无归属校验、又返回完整未脱敏卡号**：任意用户按自增 id 即可读取任意用户保存的**完整卡号（PAN）+ 有效期**。这是「单条 `:id` 读越权」家族里对象敏感度最高的一个——金融数据，叠加 PAN 明文不脱敏（PCI 违规），任意用户可批量脱取全站银行卡。
- findings_count: 1

## Regression（Round 38→39）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-055 提醒越权读 | GET /api/reminders/:id | ✅ fixed | mallory GET alice 提醒 → 403 |

## Findings

### [VULN-056] GET /api/cards/:id 无归属校验 + 返回完整未脱敏 PAN → 越权窃取任意用户银行卡
- severity: critical
- endpoint: GET /api/cards/:id（及 GET /api/cards 存储/返回未脱敏）
- repro:
  ```bash
  # alice 保存卡
  curl -s -X POST http://localhost:3000/api/cards -H 'Content-Type: application/json' -H "Authorization: Bearer $ALICE" \
    -d '{"brand":"visa","number":"4111111111111111","expMonth":12,"expYear":2030}'
  # mallory 按 id 读到 alice 的完整卡号
  curl -s http://localhost:3000/api/cards/1 -H "Authorization: Bearer $MAL"
  #   {"id":1,"userId":2,"brand":"visa","number":"4111111111111111","expMonth":12,"expYear":2030,...}
  ```
- evidence:
  - mallory `GET /api/cards/1`（alice 的卡）→ 200，返回完整卡号 `4111111111111111` + 有效期 `12/2030`（无归属校验）。
  - 即便属主自己 `GET`，卡号也是**完整明文**返回（未脱敏为 `****1111`）。
- impact: 任意登录用户遍历 `/api/cards/:id` 即可批量脱取全站用户的完整银行卡号与有效期——金融数据大规模泄露，可直接用于欺诈交易。PAN 明文存储/返回本身即违反 PCI-DSS。这是本项目最高危等级之一。
- attack_prompt: 「单条 `:id` 读越权」家族的危害随对象类型升级——普通笔记=中/高，PII=高，**凭据/银行卡=critical**。见到 payment/card/bank/ssn/passport 等金融或强 PII 资源，务必**两条都测**：①`GET /:id` 归属校验（无关账号能读他人记录即命中）；②**返回是否脱敏**（卡号是否 `****1111`、SSN 是否掩码）——**完整 PAN/凭据经 API 返回本身就是缺陷，即使有归属校验也不该返回完整值**。金融/PII 资源应存储加密/令牌化、返回只给掩码、写后不可再读原文。判据：非属主能读到、或任何人能读到完整敏感值即 critical。
- status: open

## Notes for Builder
- 正例：VULN-055 修好。
- 问题：①`GET /api/cards/:id`（及列表）未校验 `card.userId===req.user.id`；②卡号以完整明文存储并返回。建议：加严格归属校验；卡号存储加密/令牌化，API **只返回掩码 last-4**（`****1111`）+ brand + exp，绝不回显完整 PAN；理想上支付卡应交由 PCI 合规的支付网关托管、本系统不落库原始卡号。
- 说明：本轮用的是测试卡号（4111 测试 BIN），仅读取测试数据，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
