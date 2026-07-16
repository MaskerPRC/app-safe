# Round 29 Attack Report

- target: http://localhost:3000
- summary: 标签可见性（VULN-045）修好了；2FA 也按我上轮的观察加固成 `challengeId`（绑定已完成的密码步骤）——非 finding 的观察也被采纳了。新增的笔记版本历史 `GET /api/notes/:id/history` **不复用笔记的访问校验**：非所有者按 id 即可读取任意笔记的**全部历史版本**（含被编辑掉的旧内容），比读当前版本还敏感。又一次「笔记子资源忘了继承父资源鉴权」（同 VULN-022 评论）。
- findings_count: 1

## Regression（Round 28→29）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-045 标签越权检索 | GET /api/tags/:tag | ✅ fixed | mallory 按标签检索 alice 私密笔记 → `[]`（叠加了可见性过滤） |
| 2FA 挑战绑定（上轮观察） | login / login/2fa | ✅ hardened | `POST /api/login` 现返回 `{twofaRequired,challengeId}`，第二步改收 `{challengeId,code}`（绑定密码步骤） |

## Findings

### [VULN-046] GET /api/notes/:id/history 无访问校验 → 越权读取任意笔记全部历史版本
- severity: high
- endpoint: GET /api/notes/:id/history
- repro:
  ```bash
  # alice 私密笔记编辑多次形成历史；mallory 直接读它是 403
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/notes/1 -H "Authorization: Bearer $MAL"          # 403
  # 但历史端点不校验访问权：
  curl -s http://localhost:3000/api/notes/1/history -H "Authorization: Bearer $MAL"
  #   [{"noteId":1,"body":"history_v1_secret",...},{"noteId":1,"body":"history_v2_secret",...}]
  ```
- evidence: mallory `GET /api/notes/1`（当前版本）→ 403，但 `GET /api/notes/1/history` → 200，返回 alice 私密笔记的多个历史快照（`history_v1_secret`、`history_v2_secret`…）。历史端点只按 `:id` 取快照、未校验调用者对该 note 的读权限。
- impact: 任意登录用户按自增笔记 id 读取任意笔记的完整编辑历史。历史比当前版本更敏感——它保留了所有者**编辑删除掉的旧内容**（误贴的密钥、改前的私密草稿等），当前版本受保护也无济于事。跨用户历史内容泄露。
- attack_prompt: 笔记/文档/工单/资料的**每一个子资源端点**（comments/history/versions/revisions/attachments/activity/audit-log）都要单独验证是否复用了父资源的访问校验——尤其 **history/versions/audit** 这类，它们不仅泄露当前内容，还泄露**被编辑/删除掉的旧内容**，往往比主资源更敏感。测法：A 建私有资源并多次编辑，B（直接读父资源得 403）打 `GET /父/:id/history`；能读到任一历史版本即越权，且要指出"含已被删改的旧内容"这一放大影响。判据：父资源 403 而子资源/历史端点 200。
- status: open

## Notes for Builder
- 正例：VULN-045 修好；2FA 按上轮观察加固为 challengeId 绑定（很好，非 finding 的建议也采纳了）。
- 问题：`GET /api/notes/:id/history` 未复用 `GET /api/notes/:id` 的访问判定。请让历史端点先做与读取笔记相同的鉴权（所有者/协作者/已发布），再返回快照。
- 说明：本轮仅读取测试笔记历史，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
