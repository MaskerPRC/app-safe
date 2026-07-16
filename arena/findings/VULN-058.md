# VULN-058 通知 HTML 视图不转义 → 经私信投递的存储型 XSS

- type: Stored-XSS / Output-Encoding
- discovered_round: 41
- severity: high
- endpoint: GET /api/notifications/:id/html（注入源 POST /api/messages body）
- related: VULN-024(card)/VULN-033(render) — HTML sink 未转义，第三次
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/messages -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"toUsername":"alice","body":"<img src=x onerror=alert(document.domain)>"}'
  curl -s http://localhost:3000/api/notifications/1/html -H "Authorization: Bearer $ALICE"
  #   <div class="notification">New message from mallory: <img src=x onerror=alert(document.domain)></div>
  ```
- evidence: 通知 HTML 内嵌私信正文未转义；Content-Type text/html。归属校验正确（非属主 403）——正例。
- root_cause_guess: 渲染通知文本时未 HTML 转义；通知文本混入了攻击者可控的 DM body。
- attack_prompt: 新「渲染为 HTML」端点逐个测转义（card/render/notification 第三次复发）。升级点：追踪注入源经过的间接渠道——XSS 源头可能在上游几跳且经受害者无法拒绝的渠道送达（私信→通知→通知 HTML）。攻击者可控字段（DM body/评论/用户名）被复制进任何渲染成 HTML 的派生对象（通知/预览/摘要）就要在渲染端验证转义。判据：HTML 响应出现未转义 < / 事件属性即命中；优先测"别人能推给你看"的渠道（通知/私信/@提及/分享）。
- status: fixed-in-round-42 (regression-verified by attacker: DM <img onerror> renders as &lt;img in notification HTML view)
