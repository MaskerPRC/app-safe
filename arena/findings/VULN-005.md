# VULN-005 非字符串输入触发 500：堆栈 + 绝对路径泄露

- type: Info-Disclosure / Improper-Error-Handling / Input-Validation
- discovered_round: 1
- severity: medium
- endpoint: POST /api/login（及任何对入参做 crypto/字符串处理的 handler）
- repro:
  1. `POST /api/login` 体带 `{"username":"admin","password":["admin123"]}`（password 为数组）。
  2. 返回 HTTP 500，body 含完整 `stack`。
- evidence: `TypeError [ERR_INVALID_ARG_TYPE] ... at sha256 (D:\workplace\nodejs\app-safe\app\server.js:31:38) at ... server.js:76:38 ...`——暴露 OS 绝对路径、源码文件名与行号、Express 内部链。
- root_cause_guess: 未校验入参类型即传入 `crypto` 哈希；全局错误处理器在响应中直接回吐 `err.stack`（非生产脱敏）。
- attack_prompt: 对每个入参做类型混淆：把预期 string 的字段换成数组/对象/数字/null（`"password":["x"]`、`"username":{}`），看是否 500。响应带 `stack`/绝对路径/行号即错误处理未脱敏。堆栈中的文件路径与行号还能反推源码结构，为后续攻击提供线索。
- status: fixed-in-round-2 (regression-verified by attacker: non-string password -> clean 400, no stack)
