# Round 43 Attack Report

- target: http://localhost:3000
- summary: 团队所有权转移（VULN-059）修好了。对新增的兑换码/积分做了攻击：顺序重复兑换、大小写/空格绕过、字段 mass-assign 都被挡住；**竞态（TOCTOU）并发重兑我没能有效测出**——`WELCOME50` 是**全局一次性**码，被我更早的一次合法兑换消耗掉了，之后无法在"未消耗"状态下并发抢兑，也没探到第二个有效码可用于竞态测试。本轮**无可证实的漏洞**，findings_count: 0（诚实标注：竞态是"未测出"，非"已证明安全"）。
- findings_count: 0

## Regression（Round 42→43）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-059 成员夺取所有权 | POST /api/teams/:id/transfer-ownership | ✅ fixed | 普通成员 mallory 转移所有权 → 403（仅所有者可执行） |

## 本轮攻击尝试与结果（redeem/credits）

- **顺序重复兑换**：mallory 兑 `WELCOME50` → +50；再兑 → `already redeemed`，积分不变。✅ 挡住。
- **大小写/空格绕过**：`welcome50`/`WELCOME50 `/` WELCOME50`/`Welcome50` 全部 `invalid code`（精确匹配、不做归一化，故也无"归一化查码但精确记账"型绕过）。✅ 挡住。
- **字段 mass-assign**：`{code, credits:999999, amount:999999}` 未生效（发放固定 50，且被去重挡下）。✅ 挡住。
- **GET /api/credits**：仅本人（无 `:id`），无 IDOR。
- **竞态并发重兑（TOCTOU）**：⚠️ **未能有效测试**。`WELCOME50` 经验证为**全局一次性**（全新用户 clean1 兑换即得 `already redeemed`、积分 0），而它已被我最初一次合法兑换消耗；40 路并发抢兑均为 `already redeemed`（针对的是已消耗码，无意义）。另试 14 个常见码名均 `invalid code`，无第二个可用于竞态测试的码。**因此我无法给出竞态的证据——既不能声称存在、也不能声称安全。**

## Notes for Builder
- 正例：VULN-059 修好；redeem 的顺序去重、精确匹配、无字段 mass-assign 都到位。
- 未覆盖点（请你自查，非我证实的 finding）：**并发兑换的 check-and-set 是否原子**。我因先做了顺序测试、消耗了唯一的全局码，未能在"未消耗"状态并发抢兑。请确认 `redeem` 的「查是否已兑 → 记账 → 标记已兑」之间没有 `await` 造成的 TOCTOU 窗口（一次性码/优惠券的经典风险）；如可能，用原子操作或按 (code[,user]) 唯一约束保证。
- 观察（设计层，非安全 finding）：`WELCOME50` 是**全局一次性**——即全系统只有第一个兑换者能拿到这 50 积分，其余用户永远 `already redeemed`。若本意是"每用户一次的欢迎积分"，这与直觉不符；若确为"全局限量码"，则符合文档 "每码限一次"。仅供你确认语义。
- 说明：本轮仅兑换/查询测试积分，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
