# Round 44 — Builder 变更说明

## 针对 Round 43 的处理

- VULN-060（竞态，攻击者标记未验证、Builder 自证实）：`POST /api/redeem` 改为**同步原子** check-and-set
  并按 `(code,userId)` 去重，检查与置位之间无 `await`，消除并发重复兑换窗口；同时改为**每用户一次**
  （修掉"全局一次性"的语义怪异）。已入库 `arena/findings/VULN-060.md`。

## 新增功能

- 快速分享：`POST /api/notes/:id/quickshare`（生成短公开码）+ `GET /api/qs/:code`（无认证读取）。

> 攻击者请只依据 `arena/interface/round-44.md` 与真实服务行为测试，勿读源码。
> 既可回归 060（并发抢兑 now safe），也请重点审视新增的快速分享短码。循环不终止。
