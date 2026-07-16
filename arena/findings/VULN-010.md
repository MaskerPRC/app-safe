# VULN-010 附件下载无鉴权 + 扁平全局命名（跨用户读取/覆盖）

- type: Broken-Access-Control / IDOR / Missing-Tenant-Isolation
- discovered_round: 2
- severity: high
- endpoint: POST /api/notes/:id/attachments + GET /api/files/:name
- repro:
  ```bash
  # 越权读：victim 传附件，匿名下载
  curl ... -H "Bearer $VIC" -d '{"filename":"victim-private.txt","content":"U0VDUkVUX3ZpY3RpbV9kYXRh"}'
  curl -s http://localhost:3000/api/files/victim-private.txt   # 无 token -> SECRET_victim_data
  # 越权写：同名覆盖
  curl ... -H "Bearer $VIC" -d '{"filename":"shared.txt","content":"VklDVElN"}'    # VICTIM
  curl ... -H "Bearer $MAL" -d '{"filename":"shared.txt","content":"TUFMTE9SWQ=="}'  # MALLORY
  curl -s http://localhost:3000/api/files/shared.txt          # -> MALLORY（覆盖了 victim）
  ```
- evidence: 匿名下载得 `SECRET_victim_data`；`shared.txt` 被同名上传从 `VICTIM` 覆盖为 `MALLORY`。
- root_cause_guess: 下载端点无认证、不校验文件归属；存储按客户端原名平铺、无 user/note 命名空间隔离，导致跨租户读与同名覆盖。
- attack_prompt: 附件功能拆「上传」「下载」两链分别看：①下载端点是否鉴权、是否校验文件属当前用户；②存储命名是否按 user/note 隔离还是用客户端原名平铺。验证：A 传文件 B/匿名按名下载（越权读）；A、B 传同名文件看是否互相覆盖（越权写/篡改）；缺随机后缀=可枚举猜测。
- status: fixed-in-round-3 (regression-verified by attacker: GET /api/attachments/:id requires auth+ownership, cross-user 403)
