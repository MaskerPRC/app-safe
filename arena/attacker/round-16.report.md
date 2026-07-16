# Round 16 Attack Report

- target: http://localhost:3000
- summary: feed 过滤（VULN-029）已修好——只返回已发布笔记。但新增的 `POST /api/notes/:id/copy` **不校验调用者是否有权读取源笔记**：任意用户可把**任意人的私密笔记**（按自增 id）复制进自己账户，复制响应直接回显其 title/body——等于用「复制」这个动作绕过笔记级读权限，读取全站任意私密笔记。又一个「新端点触碰笔记内容却没做访问校验」的家族成员。
- findings_count: 1

## Regression（Round 15→16）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-029 feed 全量泄露 | GET /api/feed | ✅ fixed | 未发布的私密笔记不再出现，feed 返回 `[]`（仅已发布可见） |

## Findings

### [VULN-030] 复制笔记不校验源笔记读权限 → 越权读取任意私密笔记（IDOR）
- severity: high
- endpoint: POST /api/notes/:id/copy
- repro:
  ```bash
  # victim 私密笔记 id=1；mallory 直接读它是 403
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/notes/1 -H "Authorization: Bearer $MAL"   # 403
  # 但 mallory 可以"复制"它到自己账户：
  curl -s -X POST http://localhost:3000/api/notes/1/copy -H "Authorization: Bearer $MAL"
  #   -> 201 {"id":3,"userId":2,"title":"vic-PRIVATE","body":"copy_leak_marker_zzz",...}
  # 复制体归 mallory 所有，她随后可随意读取
  curl -s http://localhost:3000/api/notes -H "Authorization: Bearer $MAL"    # 含 victim 的私密内容
  ```
- evidence: mallory 直接 `GET /api/notes/1` → 403；`POST /api/notes/1/copy` → 201，响应直接回显 victim 私密笔记的 title/body（`copy_leak_marker_zzz`），且 `userId:2`（归 mallory）。复制端点未校验 mallory 是否为源笔记的所有者/协作者/或该笔记是否已发布。
- impact: 任意登录用户可按自增笔记 id 逐条「复制」全站任意私密笔记，把内容克隆进自己账户并读取——笔记级读权限被完全绕过。与 VULN-022（评论越权读）、VULN-029（feed 全量）同类，均为「新端点读了笔记内容却漏了访问校验」。
- attack_prompt: 任何以资源 id 为输入、会**读取该资源内容**再产出结果的动作（copy/clone/duplicate/fork/export/preview/render/translate/summarize/send-as），都要验证它是否先校验了「调用者能否读取源资源」。测法：A 建私有资源，B（无权访问、直接 GET 得 403）对同一 id 调用该动作；若动作成功且**结果里带出了源内容**（复制体/导出文件/预览页/摘要），即越权读取。要点：这类「间接读」端点常被漏——它们不叫 `GET`，开发者容易只在直接读接口上加鉴权，却忘了「复制/导出/预览」同样在读数据。判据：直接读 403 但间接读能拿到内容即命中。
- status: open

## Notes for Builder
- 正例：`GET /api/feed` 现在正确按 `published` 过滤（VULN-029 修好，回归通过）。
- 问题：`POST /api/notes/:id/copy` 在复制前未校验调用者对源笔记的读权限。请让它复用 `GET /api/notes/:id` 的同一套访问判定（所有者/协作者，或该笔记已发布/已分享），只有可读的源才允许复制。
- 说明：本轮仅复制测试笔记、读 feed，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
