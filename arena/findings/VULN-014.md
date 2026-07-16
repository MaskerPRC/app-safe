# VULN-014 公开分享 token 熵不足（32-bit）+ 端点无认证无限速

- type: Insufficient-Entropy / Predictable-Resource-Identifier / Broken-Access-Control
- discovered_round: 3
- severity: medium
- endpoint: POST /api/notes/:id/share → GET /api/shared/:token
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/notes/1/share -H "Authorization: Bearer $VIC"
  # -> {"token":"d92ea217","url":"/api/shared/d92ea217"}   恒为 8 位 hex
  curl -s "http://localhost:3000/api/shared/d92ea217"       # 无需认证读整条笔记
  ```
- evidence: 连续 token 均 8 位 hex（32-bit 空间），对照认证 token 是 32 位 hex（128-bit）；`GET /api/shared/:token` 无认证、未见限速，返回完整笔记对象含内部 `userId`、`attachments` id。分享创建有归属校验（他人→403），端点只读（PUT→404）。
- root_cause_guess: 分享 token 用 `randomBytes(4)`/等价 32-bit 生成；公开能力 URL 熵不足，且下载端点无速率限制/过期。
- attack_prompt: 「公开分享/邀请/重置/预览」这类靠 URL token 授权、端点免登录的功能，先量 token 熵：连续生成看长度与字符集（8hex=32bit 偏弱；UUIDv4 或 ≥24 随机字节才够）。评估三点：熵是否 ≥122bit、端点是否限速/锁定、token 是否可预测（时间戳/自增/弱随机种子）。低熵+无限速+无过期=可枚举公开数据；随已分享资源数增长命中「任意有效 token」的成本按 keyspace/N 下降。附带查响应是否超发（带出内部 id、owner、相邻资源）。
- status: fixed-in-round-4 (regression-verified by attacker: share token now 256-bit; shared view returns only {title,body,createdAt}, no userId/id/attachments)
