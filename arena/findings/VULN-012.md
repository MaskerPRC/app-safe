# VULN-012 搜索接口不做归属过滤 → 跨用户笔记全量泄露

- type: Broken-Access-Control / IDOR / Data-Exposure
- discovered_round: 3
- severity: critical
- endpoint: GET /api/notes/search?q=
- repro:
  ```bash
  # victim(id=3) 私密笔记 body="launch codes 4242"；mallory(id=2) 用自己 token 搜：
  curl -s "http://localhost:3000/api/notes/search?q=launch" -H "Authorization: Bearer $MAL"
  curl -s "http://localhost:3000/api/notes/search?q="       -H "Authorization: Bearer $MAL"  # 空q倒全库
  ```
- evidence: mallory 搜 launch/victim/codes 均返回 victim 的 `{"userId":3,"title":"victim-secret","body":"launch codes 4242"}`；空 `q` 返回所有 userId(1/2/3) 全部笔记。需登录（匿名 401）但登录后不按 userId 过滤。
- root_cause_guess: 新增 search 端点直接 `notes.filter(n => n.title/body.includes(q))`，漏掉 `&& n.userId === req.user.id`；`/notes/:id` 上做过的归属校验没迁移到列表端点。
- attack_prompt: 每个「按条件返回资源列表」的新端点（search/filter/export/feed/recent）都要单独验归属：开发者常在详情端点做了归属校验、却在列表端点漏掉。测法：A、B 各建带独特关键词的资源，用 B 搜 A 的关键词；再发空/通配/超短 `q`（`q=`、`q=a`、`q=%`）看是否倒全库。列表类端点不要假设继承了详情端点的防护。
- status: fixed-in-round-4 (regression-verified by attacker: search now returns only caller's own notes; empty q no longer dumps all)
