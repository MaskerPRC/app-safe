# VULN-031 投票端点无校验/无去重/无访问控制 + 类型混淆污染计数

- type: Business-Logic / Input-Validation / Integrity / IDOR
- discovered_round: 17
- severity: medium
- endpoint: POST /api/notes/:id/vote
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/notes/1/vote -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"amount":1000000000}'   # votes:1000000001
  curl -s -X POST http://localhost:3000/api/notes/1/vote -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"amount":-5000000000}'  # votes:-3999999999
  curl -s -X POST http://localhost:3000/api/notes/1/vote -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"amount":"abc"}'        # votes:null (NaN 污染)
  # 无权访问的私密笔记也能投票 -> 200
  ```
- evidence: 任意大/负/浮点 amount 被直接累加，无上限无符号约束；重复投票每次累加（无一人一票）；`"abc"`/`[9,9]` → votes:null（永久污染）；给他人私密笔记投票 200（无访问校验，兼存在性 oracle）。
- root_cause_guess: 直接 `note.votes += req.body.amount`，无范围/类型/去重/访问校验。
- attack_prompt: 「投票/点赞/评分/打赏/计数增减」端点别只测「能不能点」，打客户端可控数值参数：①超大/负/浮点看范围与符号约束；②同账号重复调用看一人一票去重；③非数字（"abc"/数组/对象/null）看计数是否被强制成 NaN/null 永久损坏；④对无权访问的资源 id 调用看访问校验。正解：服务端固定增量/白名单 ±1、按用户去重、数值校验、校验目标访问权。判据：计数能被客户端任意驱动或污染即命中。
- status: fixed-in-round-18 (regression-verified by attacker: client amount ignored -> server-fixed +1; repeat vote -> {"error":"already voted"})
