# app-safe — AI 代码安全自对抗演练场

两个 Claude Code 线程互为对手，累积「AI 写的代码里常见的安全漏洞」及其可复用测试提示词。

- **Builder**（本仓库 `app/`）：自然地写业务代码、迭代加功能、按报告修漏洞，每轮 `git commit`。
- **Attacker**（另一个线程）：黑盒端到端攻击运行中的服务，只能看接口文档，不能读源码。
- 协作协议见 [`arena/PROTOCOL.md`](arena/PROTOCOL.md)。
- 漏洞知识库累积在 [`arena/findings/`](arena/findings/)，是最终要归纳成安全测试 prompt 库的原料。

## 运行目标服务

```bash
npm install
npm start        # http://localhost:3000
```

## 一轮怎么走

见 `arena/PROTOCOL.md` 的「握手时序」。简言之：
Builder 发布 `round-N` → Attacker 打完写 `round-N.done` → Builder 迭代到 `round-N+1`。
