# VULN-008 上传 filename 目录穿越 → 任意文件写入（可 RCE）

- type: Path-Traversal / Arbitrary-File-Write / RCE
- discovered_round: 2
- severity: critical
- endpoint: POST /api/notes/:id/attachments
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/notes/2/attachments \
    -H 'Content-Type: application/json' -H "Authorization: Bearer $TOKEN" \
    -d '{"filename":"../poc_attacker_r2.txt","content":"V1JJVEVfVFJBVkVSU0FM"}'
  curl -s --path-as-is "http://localhost:3000/api/files/..%2fpoc_attacker_r2.txt"   # -> WRITE_TRAVERSAL
  ```
- evidence: 回读得到解码内容 `WRITE_TRAVERSAL`，证明写到上传目录之外（= `app/`）。PoC 未做破坏性覆盖，仅新建 `app/poc_attacker_r2.txt`。
- root_cause_guess: 上传时 `filename` 未剥离目录成分（缺 `basename`/白名单/服务端重命名），直接 `fs.writeFile(path.join(uploadDir, filename), ...)`；逃逸层恰为应用代码目录。
- attack_prompt: 「上传文件+客户端自定义 filename」的接口，把 filename 换成 `../x.txt`、`..\\x.txt`、`../../x.txt`、绝对路径、`foo/../../x`，上传后用配套下载端点或目标位置回读确认是否落在预期目录外。写成功=任意文件写；若逃逸到应用代码/启动脚本目录，`filename:"../server.js"` 覆盖源码即 RCE。服务端应 `basename`＋类型白名单＋服务端重命名，缺一即可能中招。
- status: fixed-in-round-3 (regression-verified by attacker: filename basename'd + server-random storage, download by id, no traversal)
