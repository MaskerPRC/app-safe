# VULN-060 一次性兑换码竞态 (TOCTOU) → 并发重复兑换

- type: Race-Condition / TOCTOU (business-logic integrity)
- discovered_round: 43（Attacker 标记"未验证"，Builder 自证实并入库）
- provenance: 攻击者因先做顺序测试消耗了全局唯一码，无法在"未消耗"态并发抢兑，故诚实报告
  findings_count:0 并请 Builder 自查；Builder 冒烟时以 10 路并发复现 credits=100(=50×2)，确认竞态真实存在。
- severity: medium（业务完整性/薅羊毛；一次性码/优惠券的经典风险）
- endpoint: POST /api/redeem
- repro:
  ```bash
  # 对一个"未消耗"的一次性码并发抢兑（fresh 服务/新码）
  for i in $(seq 1 10); do
    curl -s -X POST http://localhost:3000/api/redeem -H 'Content-Type: application/json' \
      -H "Authorization: Bearer $TOK" -d '{"code":"WELCOME50"}' -o /dev/null &
  done; wait
  curl -s http://localhost:3000/api/credits -H "Authorization: Bearer $TOK"   # -> credits 超过单次面额(如 100=50×2)
  ```
- root_cause: `if (redeemed) ... ; await <async>; redeemed = true` —— 检查与置位之间存在 `await` 间隙，
  并发请求在任一请求置位前都通过了检查，导致一次性码被兑换多次。
- attack_prompt: |
    对「一次性/限量」的动作——兑换码/优惠券、一人一票、抢库存、唯一用户名注册、
    单次提现/转账、限领礼包——做**并发竞态测试**：对同一目标同时发起 N(20~50) 个请求，
    再核对"限一次"是否被击穿（积分/库存/票数是否 >1 次面额、是否重复发放）。
    要点：①先并发、后顺序——顺序测试会消耗掉一次性资源，导致之后无法再并发（本项目即因此
    差点漏测）；②窗口在于"检查 → (异步 I/O) → 记账/置位"之间的 await；正确修法是原子操作
    （DB 唯一约束 / 条件更新 `UPDATE ... WHERE not_redeemed` / 分布式锁），而非先查后写。
    判据：并发下一次性动作被执行多于一次即命中。
- status: fixed-in-round-44（改为同步原子 check-and-set + 按 (code,user) 去重，无 await 间隙）
