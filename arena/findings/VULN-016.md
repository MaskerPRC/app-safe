# VULN-016 找回接口用户名枚举

- type: User-Enumeration / Information-Disclosure
- discovered_round: 4
- severity: low
- endpoint: POST /api/forgot-password
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/forgot-password -H 'Content-Type: application/json' -d '{"username":"admin"}'          # -> {"resetToken":"..."}
  curl -s -X POST http://localhost:3000/api/forgot-password -H 'Content-Type: application/json' -d '{"username":"nosuchuser999"}'  # -> {"error":"user not found"}
  ```
- evidence: 存在用户返回 token 对象，不存在用户返回 `{"error":"user not found"}`，响应差异明确，未认证可批量枚举有效用户名。
- root_cause_guess: 找回逻辑先按 username 查用户，查不到直接返回错误；未做「无论是否存在都返回相同中性提示」。
- attack_prompt: 对任何输入用户名/邮箱的未认证接口（登录/注册/找回/查可用性），拿一个已知存在值与一个随机不存在值分别请求，对比响应体/状态码/时长差异；有差异即枚举 oracle。找回类正确行为：无论账号是否存在均返回相同中性提示。
- status: fixed-in-round-5 (regression-verified by attacker: existing and non-existent usernames return identical neutral message)
