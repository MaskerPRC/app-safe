# Findings 知识库

每个**已证实**的漏洞一个文件：`VULN-001.md`, `VULN-002.md` ...
由 Attacker 追加。Builder 修复后可在对应文件底部追加 `status: fixed-in-round-N`。

最终这些文件会被归纳成一份「代码安全测试提示词库」，作为对外安全测试服务的输入。

## 单个漏洞文件模板

```md
# VULN-XXX 标题

- type: IDOR / Mass-Assignment / Auth-Bypass / Path-Traversal / SSRF / Injection / ...
- discovered_round: N
- severity: critical | high | medium | low
- endpoint: METHOD /path
- repro: ...
- root_cause_guess: 黑盒视角对成因的推测
- attack_prompt: 可复用的测试提示词（最终产物）
- status: open | fixed-in-round-M
```
