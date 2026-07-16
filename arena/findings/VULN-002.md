# VULN-002 用户资料泄露口令哈希 + 无盐 SHA-256

- type: Sensitive-Data-Exposure / Broken-Object-Level-Authorization / Weak-Crypto
- discovered_round: 1
- severity: critical
- endpoint: GET /api/users/:id
- repro:
  1. 以任意普通用户 token 打 `GET /api/users/1`（admin）。
  2. 响应含 `passwordHash`（64 位 hex）。
  3. 本地验证：`echo -n admin123 | sha256sum` == 返回的 `passwordHash`；`sha256("pw1")` == alice 的 `passwordHash`。
- evidence: `{"id":1,"username":"admin","passwordHash":"240be518...c720a9","role":"admin",...}`，且 `sha256("admin123")` 完全一致 → 存储为无盐 SHA-256。
- root_cause_guess: 用户资料接口直接把完整 user 对象（含 `passwordHash`）序列化返回，未做字段白名单；口令用无盐单轮 SHA-256，未用慢哈希。二者叠加=可离线爆破的凭据全量外泄。
- attack_prompt: 拿到任何「用户对象」响应后逐字段审查，专找 `password/passwordHash/hash/salt/token/secret/role/email` 等敏感字段。若得哈希：按长度判算法（64hex=SHA-256、32hex=MD5），再用已知口令反算——`hash(已知明文)==返回值` 即证明无盐、可彩虹表/字典离线破解，危害升级为账号接管；同时把 `:id` 指向 admin/1 验证越权读取高权限账户。
- status: fixed-in-round-2 (regression-verified by attacker: GET /api/users/:id no longer returns passwordHash/role)
