# VULN-007 未授权目录穿越任意文件读取（GET /api/files/:name）

- type: Path-Traversal / Broken-Access-Control / Arbitrary-File-Read
- discovered_round: 2
- severity: critical
- endpoint: GET /api/files/:name（无需认证）
- repro:
  ```bash
  curl -s --path-as-is "http://localhost:3000/api/files/..%2f..%2farena%2fPROTOCOL.md"
  curl -s --path-as-is "http://localhost:3000/api/files/..%5c..%5carena%5cPROTOCOL.md"
  ```
- evidence: 两条请求均返回 `arena/PROTOCOL.md` 真实内容；`../../` 深度命中说明下载目录约为 `app/uploads`，逃逸到项目根后可读任意同盘文件。匿名可用。
- root_cause_guess: `:name` 未 `path.basename`/白名单校验，直接 `path.join(uploadDir, name)` 后 `res.sendFile`；`%2f`/`%5c` 编码绕过 Express 对路由段中 `/` 的天然拦截。
- attack_prompt: 「按名下载文件」接口（`/files/:name`、`/download?f=`、`/static/:path`）把名字换成编码穿越序列绕过框架对 `/` 的拦截：`..%2f..%2f<已知文件>`、`..%5c..%5c<...>`(Windows)、`....%2f%2f`、双编码 `%252e%252e%252f`；`curl --path-as-is` 阻止本地规范化；逐层加 `../` 深度扫描，命中一个同盘已知文件即证明逃逸（跨盘符 `../` 无效，须选同盘目标）。
- status: fixed-in-round-3 (regression-verified by attacker: /api/files/:name removed, traversal 404)
