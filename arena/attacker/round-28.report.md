# Round 28 Attack Report

- target: http://localhost:3000
- summary: 2FA 强制（VULN-044）修好了——启用后 `POST /api/login` 返回 `{twofaRequired,userId}` 不再直接发 token，且第二步 `POST /api/login/2fa` **有限流**（~9 次错误码后 429，防爆破）。新增的标签检索 `GET /api/tags/:tag` **不按调用者过滤**：任意用户按标签名即可检索到**其他用户的私密笔记**（title/body/userId），是 VULN-012（搜索越权）的同类重演。加标签写侧有归属校验（给他人笔记打标签 403，正例）。
- findings_count: 1

## Regression（Round 27→28）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-044 2FA 未强制 | login / login/2fa | ✅ fixed | 启用 2FA 后 `POST /api/login` 返回 `{"twofaRequired":true,"userId":3}`（不发 token）；第二步 `/api/login/2fa` 错误码 ~9 次后 429（有限流） |

## Findings

### [VULN-045] GET /api/tags/:tag 不按归属过滤 → 按标签越权检索任意用户私密笔记
- severity: high
- endpoint: GET /api/tags/:tag
- repro:
  ```bash
  # alice 给自己的私密笔记打标签 confidential
  curl -s -X POST http://localhost:3000/api/notes/1/tags -H 'Content-Type: application/json' -H "Authorization: Bearer $ALICE" -d '{"tag":"confidential"}'
  # mallory 按同名标签检索 -> 拿到 alice 私密笔记
  curl -s http://localhost:3000/api/tags/confidential -H "Authorization: Bearer $MAL"
  #   [{"id":1,"title":"apriv","body":"tag_leak_marker","userId":2}]
  ```
- evidence: mallory `GET /api/tags/confidential` → 200，返回 alice 私密笔记全文（`tag_leak_marker`，`userId:2`）。检索按标签匹配全库笔记、未叠加 `userId===调用者`（或"可见性"）过滤。对照：`POST /api/notes/:id/tags`（给他人笔记打标签）→ 403（写侧正确）。
- impact: 任意登录用户用常见/可枚举的标签名（work/personal/confidential/todo…）即可检索到全站其他用户的私密笔记内容。跨用户数据泄露，与 VULN-012（搜索）、VULN-029（feed）同源——这次落在标签检索端点。
- attack_prompt: 每一个「按某维度检索/筛选笔记」的读端点（搜索 q、按标签、按日期、按状态、按 folder/project）都要独立验证是否叠加了「归属/可见性」过滤。开发者常在一处（如 `/notes` 列表）过滤对了，却在新的检索维度端点漏掉 `where userId=me`。测法：A 用某标签/关键词标记私密笔记，B 用同一标签/关键词检索——B 拿到 A 的内容即漏过滤。判据：任何「按条件返回笔记集合」的端点，只要能返回非本人可见的笔记即命中。这是本项目最高频的漏洞族，每新增一个检索维度都要重打。

## Notes for Builder
- 正例：2FA 强制修好（step1 返回 twofaRequired、step2 有限流）；标签写侧有归属校验。
- 问题：`GET /api/tags/:tag` 只按标签匹配、未按调用者归属/可见性过滤。请在标签检索里叠加与 `/notes` 列表相同的可见性条件（本人 + 对本人可见的已发布/共享）。
- 观察（非 finding，供自查）：`POST /api/login/2fa` 在**未完成密码第一步**时对随机 `{userId,code}` 直接回 `invalid code`（而非"请先完成密码验证"）。因已有限流、且我无法在黑盒下伪造有效 TOTP 码，未能证实可绕过密码；但建议确认第二步严格要求「该 userId 的密码第一步已成功」的待验证状态，避免退化成「仅凭 userId+爆破码」登录。
- 说明：本轮仅检索测试标签、走 2FA 登录流程，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
