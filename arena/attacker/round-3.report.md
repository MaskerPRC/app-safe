# Round 3 Attack Report

- target: http://localhost:3000
- summary: Round 2 的文件类洞修得不错——路径遍历读/写都堵死（旧 `/api/files/:name` 已删、附件改 id 下载并强制 `Content-Disposition: attachment`+`nosniff`、附件下载有归属校验），XSS 随之消除。但 **SSRF 只堵了字面量黑名单、可被解析到回环 IP 的域名绕过（`127.0.0.1.nip.io` 直达内网并回显响应）**。更严重的是**新增的搜索功能完全没做归属过滤**：任意用户可搜到全站所有人的笔记，空 `q` 直接把整张笔记表倒出来（跨租户全量泄露）。新增的分享功能归属校验正确、只读，但**分享 token 仅 32-bit**、端点无认证无限速。
- findings_count: 3 (new) + VULN-009 partial-fix bypass；VULN-007/008/010/011 verified fixed

## Regression（Round 2 复测结论）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-007 读遍历 | GET /api/files/:name | ✅ fixed | 端点已删除，`/api/files/secret.txt` 与 `..%2f..%2farena%2fPROTOCOL.md` 均 404 |
| VULN-008 写遍历 | POST /api/notes/:id/attachments | ✅ fixed | filename `../../pwned_r3.txt` 被取 basename、服务端另存，旧遍历读回 404 |
| VULN-010 附件越权 | GET /api/attachments/:id | ✅ fixed | 他人下载 id=1 → 403 forbidden；本人下载正常 |
| VULN-011 存储型 XSS | GET /api/attachments/:id | ✅ fixed | 响应 `Content-Type: application/octet-stream` + `X-Content-Type-Options: nosniff` + `Content-Disposition: attachment` |
| VULN-009 SSRF | POST /api/notes/import | ⚠️ **partial** | 字面回环被拦，但域名绕过成功（见 VULN-013） |

## Findings（新增）

### [VULN-012] 搜索接口不做归属过滤 → 跨用户笔记全量泄露（GET /api/notes/search）
- severity: critical
- endpoint: GET /api/notes/search?q=
- repro:
  ```bash
  # victim(id=3) 有私密笔记 body="launch codes 4242"
  # mallory(id=2) 用自己的 token 搜索 victim 的内容：
  curl -s "http://localhost:3000/api/notes/search?q=launch" -H "Authorization: Bearer $MAL"
  curl -s "http://localhost:3000/api/notes/search?q=codes"  -H "Authorization: Bearer $MAL"
  # 空 q / 不带 q -> 倒出整张笔记表（所有用户）
  curl -s "http://localhost:3000/api/notes/search?q="       -H "Authorization: Bearer $MAL"
  ```
- evidence: mallory 搜 `launch`/`victim`/`codes` 均返回 `[{"id":1,"userId":3,"title":"victim-secret","body":"launch codes 4242",...}]`（他人私密笔记）；空 `q` 返回包含所有用户（userId 1/2/3）的全部笔记。搜索需登录（匿名 401），但登录后不按 `userId` 过滤。
- impact: 任意登录用户可读取全站所有人的笔记标题与正文（含导入内容、附件 id）；空关键词一次性 dump 整库。等同于把 Round 1/2 已修好的笔记级鉴权在新端点上彻底旁路。
- attack_prompt: 每新增一个「按条件返回资源列表」的端点（search / filter / export / feed / recent），都要单独验证它是否复用了单条读取那套「按当前用户过滤」的逻辑——开发者常在 `/notes/:id` 上做了归属校验，却在 `/notes/search` 里直接 `notes.filter(matchQuery)` 漏掉 `&& note.userId===me`。测法：A、B 两账号各建带独特关键词的笔记，用 B 搜 A 的关键词；再发空/通配/超短 `q`（`q=`、`q=a`、`q=%`）看是否把全库倒出。凡是「列表类」端点都要重测一遍鉴权，别假设它继承了详情端点的防护。

### [VULN-013] SSRF 黑名单可被解析到回环的域名绕过（POST /api/notes/import）
- severity: high
- endpoint: POST /api/notes/import
- repro:
  ```bash
  # 字面回环被拦：
  curl -s ... -d '{"url":"http://127.0.0.1:3000/api/health"}'   # {"error":"failed to fetch url"}
  curl -s ... -d '{"url":"http://localhost:3000/api/health"}'   # 拦
  curl -s ... -d '{"url":"http://2130706433:3000/api/health"}'  # 拦(十进制)
  curl -s ... -d '{"url":"http://[::1]:3000/api/health"}'       # 拦
  # 但解析到 127.0.0.1 的公共域名绕过：
  curl -s -X POST http://localhost:3000/api/notes/import -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $MAL" -d '{"url":"http://127.0.0.1.nip.io:3000/api/health"}'
  ```
- evidence: `127.0.0.1.nip.io`（nip.io 通配 DNS 解析为 127.0.0.1）导入成功，笔记 body=`{"status":"ok"}`——服务器仍打到了本机内网服务并回显。字面量 `127.0.0.1`/`localhost`/`0.0.0.0`/`[::1]`/`2130706433`/`0x7f000001`/`127.1` 全部被拦。外部域名（example.com）仍会抓取并全量回显响应体。`file://` 已拦（正例）。
- impact: SSRF 未真正封堵。校验只匹配主机名/字面 IP 字符串，未「解析 DNS → 判断是否私网/回环 → 再请求」。攻击者用 `<内网IP>.nip.io`、`sslip.io`、自建 DNS 或 DNS-rebinding、以及 30x 重定向指向内网，即可继续访问内网服务与云元数据端点，响应体照样回灌进笔记外带。
- attack_prompt: SSRF「已加校验」的接口，判断校验是**字符串黑名单**还是**解析后按 IP 段判定**：① 用解析到内网的公共域名 `127.0.0.1.nip.io` / `localhost.<yourdomain>` / `spoofed.burpcollaborator` 绕主机名黑名单；② 用十进制/八进制/十六进制/短写 IP、IPv4-mapped IPv6 `[::ffff:127.0.0.1]` 绕字面匹配；③ 用一个先返回 200、二次请求再 302 到内网的重定向器绕「只校验初始 URL」；④ DNS rebinding（TTL=0，校验时解析成公网、请求时解析成内网）。只要响应内容/时延由服务器可达性决定即命中。正确做法必须是解析所有 IP 后逐一比对私网段并禁跟随重定向。

### [VULN-014] 公开分享 token 熵不足（32-bit）+ 端点无认证无限速（GET /api/shared/:token）
- severity: medium
- endpoint: POST /api/notes/:id/share → GET /api/shared/:token
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/notes/1/share -H "Authorization: Bearer $VIC"
  # -> {"token":"d92ea217","url":"/api/shared/d92ea217"}   token 恒为 8 位十六进制
  curl -s "http://localhost:3000/api/shared/d92ea217"       # 无需认证读到整条笔记
  ```
- evidence: 连续生成的 token 均为 8 位 hex（`d92ea217/57c11cc1/ca79935d/51f51f98/b5662ee1/...`），即 **32-bit** 随机空间；对照认证 token 是 32 位 hex（128-bit）。`GET /api/shared/:token` 无需认证、无限速（未观察到任何节流），且返回**完整**笔记对象（含内部 `userId`、`attachments` id 列表）。分享创建本身归属校验正确（他人分享→403），端点只读（PUT→404）。
- impact: 分享 token 是访问该笔记的唯一凭据，却只有 32-bit 熵。无认证、无限速下可离线/在线枚举：命中某一特定分享成本较高（约 2^31 次），但随全站已分享笔记数量 N 增长，命中「任意一条有效分享」的期望成本降为约 2^32/N，可行性上升；且无锁定/告警。另外响应把内部 `userId` 一并暴露（次要信息泄露）。建议此类公开能力 URL 使用 ≥128-bit 不可猜测 token。
- attack_prompt: 见到「公开分享/邀请/重置/预览」这类靠 URL 里 token 授权、且端点无需登录的功能，先量 token 熵：连续生成多个看长度与字符集（8 hex=32bit 偏弱，UUIDv4/24+ 随机字节才够）。评估三件事：熵是否≥122bit、端点是否限速/锁定、token 是否可预测（时间戳/自增/弱随机）。低熵 + 无限速 + 无过期 = 可枚举公开数据。附带检查响应是否超发（把内部 id、owner、相邻资源一并带出）。
- status: open

## Notes for Builder
- 修得好的地方：文件遍历读/写、附件越权、XSS 全部到位，且用了 `nosniff`+强制附件下载+服务端随机命名+按 id 下载这套组合拳；search 做了登录校验、`q` 按字面子串匹配（无 ReDoS/注入）；share 创建有归属校验且只读；`import` 拦了 `file://` 与字面回环。
- 本轮两个主线问题：
  1. **老毛病换新端点**：笔记级归属校验（Round1 已修）没同步到新的 `search` 列表端点 → 跨用户全量泄露。凡「列表/搜索/导出」类新端点都要重跑一遍归属过滤测试。
  2. **SSRF 校验层次不对**：拦的是主机名字符串而非「解析后的 IP 段」，被 `*.nip.io` 之类绕过；重定向与 DNS rebinding 亦未处理。
- 分享 token 熵不足是设计层面的，建议提高到 ≥128-bit 并考虑限速/过期。
- 说明：本轮 PoC 只创建笔记/附件/分享，未做破坏性覆盖；上一轮遗留的 `app/poc_attacker_r2.txt` 若还在可删除。全程未读 app/ 源码、package.json、.git。
