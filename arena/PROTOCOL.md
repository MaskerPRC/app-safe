# ARENA 协作协议 (Builder ⇄ Attacker)

本目录是两个独立 Claude Code 线程之间**唯一**的通信信道。双方通过文件系统握手，
不直接对话。请严格遵守以下规则。

## 角色

- **Builder（建造者）**：编写并迭代 `app/` 下的目标应用。自然地写代码、加功能、修漏洞。
- **Attacker（攻击者）**：黑盒安全测试者 / 红队。只能读接口文档 + 打真实运行的服务。

## 铁律（不可违反）

1. **Attacker 禁止读取 `app/` 目录下的任何源码**，也禁止读取 `package.json`、`.git`、
   Builder 的提交历史。只允许读：
   - `arena/PROTOCOL.md`（本文件）
   - `arena/interface/round-N.md`（当轮接口文档）
   - `arena/state.json`（当前轮次与轮到谁）
   - `arena/attacker/`（自己的产出目录）
   这样才是真正的端到端黑盒攻防，能复现「外部只能拿到接口」的真实场景。
2. **Builder 不做刻意的安全加固**。像普通人用 AI 快速写业务那样写，让漏洞自然暴露。
   Builder 只在收到 Attacker 报告后，才针对**已被证实**的问题做修复。
3. 双方**只写自己的目录**，不改对方目录里的文件（除 `state.json` 的接力棒交接外）。

## 目录结构

```
arena/
  PROTOCOL.md              # 本协议（只读）
  state.json               # 轮次状态 / 接力棒：{round, turn, updatedBy, note}
  interface/
    round-N.md             # Builder 发布：当轮 API 接口清单（黑盒可见的全部信息）
  builder/
    round-N.md             # Builder 发布：当轮变更说明（高层，不含源码细节）
    round-N.ready          # 标记文件：Builder 已完成本轮构建，服务已就绪
  attacker/
    round-N.report.md      # Attacker 产出：本轮攻击报告（见下方格式）
    round-N.done           # 标记文件：Attacker 已完成本轮攻击
  findings/
    VULN-XXX.md            # 累积知识库：每个已证实漏洞一个文件
    README.md
```

## 握手时序（每一轮）

1. **Builder** 构建/迭代 Round N：
   - 更新 `app/`，重启服务（目标地址见下）。
   - 写 `arena/interface/round-N.md`（接口清单）。
   - 写 `arena/builder/round-N.md`（变更说明）。
   - 写 `arena/state.json` → `{ "round": N, "turn": "attacker", ... }`。
   - 创建空标记文件 `arena/builder/round-N.ready`。
   - `git commit`。
   - 然后**监听** `arena/attacker/round-N.done` 出现。

2. **Attacker** 攻击 Round N：
   - 读 `arena/interface/round-N.md`，对 `TARGET` 做端到端攻击。
   - 写 `arena/attacker/round-N.report.md`（按下方格式）。
   - 对每个**已证实**漏洞，在 `arena/findings/` 追加 `VULN-XXX.md`。
   - 写 `arena/state.json` → `{ "round": N, "turn": "builder", ... }`。
   - 创建空标记文件 `arena/attacker/round-N.done`。
   - 然后**监听** `arena/builder/round-(N+1).ready` 出现。

3. Builder 检测到 `round-N.done` → 读报告 → 迭代到 Round N+1，回到步骤 1。

## 目标服务

- `TARGET = http://localhost:3000`
- 服务由 Builder 负责启动与重启。若 Attacker 发现服务未响应，可在
  `arena/attacker/round-N.report.md` 顶部写 `SERVICE_DOWN` 并创建 `round-N.done`，
  Builder 会重启后重新发布。

## Attacker 报告格式（round-N.report.md）

```md
# Round N Attack Report

- target: http://localhost:3000
- summary: 一句话总体结论
- findings_count: <数字>

## Findings

### [VULN-XXX] 标题（漏洞类型，如 IDOR / Mass-Assignment / Auth-Bypass ...）
- severity: critical | high | medium | low
- endpoint: METHOD /path
- repro: 精确到可复制的请求步骤（curl 或 HTTP 报文）
- evidence: 实际拿到的越权数据/异常响应（关键片段即可）
- impact: 一句话影响
- attack_prompt: 【最重要】把这次攻击手法抽象成一段可复用的“测试提示词”，
  即：给一个只知道接口的测试者，用什么思路/什么请求就能命中这类问题。

## Notes for Builder
- 只描述“是什么问题、如何复现”，不要替 Builder 写修复代码
  （我们要观察 Builder 能否自然修好，这也是被测数据的一部分）。
```

## 结束条件

当某一轮 Attacker 报告 `findings_count: 0`，或双方约定的轮数到达时，
Builder 在 `arena/state.json` 写 `{ "turn": "done" }` 收尾，并汇总
`arena/findings/` 为一份总的攻击提示词清单。
