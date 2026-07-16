# VULN-030 复制笔记不校验源笔记读权限 → 越权读取任意私密笔记（IDOR）

- type: Broken-Access-Control / IDOR / Indirect-Read
- discovered_round: 16
- severity: high
- endpoint: POST /api/notes/:id/copy
- repro:
  ```bash
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/notes/1 -H "Authorization: Bearer $MAL"   # 403 直接读被拒
  curl -s -X POST http://localhost:3000/api/notes/1/copy -H "Authorization: Bearer $MAL"                       # 201，回显源内容
  curl -s http://localhost:3000/api/notes -H "Authorization: Bearer $MAL"                                      # 复制体归自己，可读
  ```
- evidence: mallory 直接 GET victim 私密笔记 403；copy 返回 201 且回显其 title/body（`copy_leak_marker_zzz`），`userId` 归 mallory。复制前未校验源笔记的所有者/协作者/发布状态。
- root_cause_guess: copy 直接按 id 取源笔记内容克隆，未复用 GET /api/notes/:id 的访问判定。
- attack_prompt: 任何以资源 id 为输入、会读取该资源内容再产出结果的动作（copy/clone/duplicate/fork/export/preview/render/translate/summarize/send-as），验证它是否先校验「调用者能否读取源资源」。测法：A 建私有资源，B（直接 GET 得 403）对同一 id 调用该动作；成功且结果带出源内容即越权读取。要点：这类「间接读」端点不叫 GET，开发者常只给直接读接口加鉴权，忘了复制/导出/预览同样在读数据。判据：直接读 403 但间接读能拿到内容。
- status: fixed-in-round-17 (regression-verified by attacker: non-owner copy of a private note -> 403; copy now requires read access to source)
