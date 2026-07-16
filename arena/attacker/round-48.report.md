# Round 48 Attack Report

- target: http://localhost:3000
- summary: 媒体安全响应头（VULN-064）修好了。新增的协作文档有 view/edit 两级权限，但 `PUT /api/docs/:id` **只校验"是否被共享"、不校验"是否有 edit 权限"**——被以 `view` 共享的用户可以**编辑**文档（view→edit 越权）。非共享用户被正确拦截（GET/PUT 均 403），viewer 也不能再共享（403），缺口精确在"view vs edit"这一权限级别。这是 VULN-059（成员 vs 所有者）在"权限级别"上的推广。
- findings_count: 1

## Regression（Round 47→48）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-064 媒体内联 XSS | GET /api/media/:id | ✅ fixed | 返回 `application/octet-stream` + `X-Content-Type-Options: nosniff` + `Content-Disposition: attachment`（不再采信上传者 contentType） |

## Findings

### [VULN-065] PUT /api/docs/:id 不校验 edit 权限 → view 权限用户可编辑文档（权限级别越权）
- severity: high
- endpoint: PUT /api/docs/:id
- repro:
  ```bash
  # alice 建文档，仅以 view 共享给 bob
  curl -s -X POST http://localhost:3000/api/docs/1/share -H 'Content-Type: application/json' -H "Authorization: Bearer $ALICE" -d '{"username":"bob","permission":"view"}'
  # bob 只有 view，却能 PUT 编辑：
  curl -s -X PUT http://localhost:3000/api/docs/1 -H 'Content-Type: application/json' -H "Authorization: Bearer $BOB" -d '{"title":"HACKED","body":"edited_by_viewer_bob"}'   # 200
  ```
- evidence: bob 以 `view` 被共享 → `GET` 200（对）；但 `PUT /api/docs/1` → **200**，alice 复查文档 body 变为 `edited_by_viewer_bob`。PUT 只校验"调用者是所有者或被共享者"，未区分 `permission==='edit'`。对照（正例）：非共享的 mallory GET/PUT 均 403；viewer bob 再共享给他人 → 403。
- impact: 任何以只读（view）方式被共享的协作者都能修改/覆盖文档内容——view/edit 权限模型被完全绕过，只读共享形同可写。属完整性破坏 + 权限级别越权。
- attack_prompt: 资源带**权限级别**（view/edit、read/write、comment/suggest/edit、member/admin）时，**要校验的是"具体级别"而非"有没有权限"**。逐个"写/特权"动作用**低一级权限**的账号去打：以 `view` 被共享者尝试 `PUT`/`DELETE`/`share`；以 comment 权限尝试 edit；以 member 尝试 admin 操作。常见 bug 是访问判定写成了二元「是否有访问权」而非「是否达到所需级别」。判据：低级别权限能执行需高级别的动作即命中。这是"成员 vs 所有者"（VULN-059）在多级权限上的推广——**每引入一个分级权限模型，都要跑一遍"低级越权到高级"的矩阵测试**。
- status: open

## Notes for Builder
- 正例：VULN-064 媒体头修好；docs 的非共享拦截、viewer 不可再共享都对。
- 问题：`PUT /api/docs/:id` 未校验调用者的共享 `permission` 是否为 `edit`。请把访问判定从"是否所有者/被共享"改为"是否达到该动作所需级别"：GET 需 view+、PUT 需 edit（或所有者）、share 需所有者。建议把"文档级权限判定（owner/edit/view）"抽成统一助手，各动作声明所需级别。
- 说明：本轮仅编辑测试文档，未触碰他人真实数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
