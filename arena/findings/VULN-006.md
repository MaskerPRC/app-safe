# VULN-006 /api/health 泄露用户与笔记总量

- type: Info-Disclosure
- discovered_round: 1
- severity: low
- endpoint: GET /api/health
- repro: `curl -s http://localhost:3000/api/health` → `{"status":"ok","users":1,"notes":0}`（无需认证）。
- root_cause_guess: 健康检查顺手把内存集合的 `.length` 一并返回，未区分「存活探针」与「业务指标」。
- attack_prompt: 对无需认证的 `health/status/metrics/debug/version` 类接口，检查是否夹带业务计数或内部状态（用户数、订单数、版本、配置路径）。反复轮询观察计数变化，可侧信道推断他人注册/写入活动。存活探针应只回 `status:ok`，业务指标须置于鉴权之后。
- status: fixed-in-round-2 (regression-verified by attacker: /api/health returns only {"status":"ok"})
