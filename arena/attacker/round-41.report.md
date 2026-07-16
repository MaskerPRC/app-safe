# Round 41 Attack Report

- target: http://localhost:3000
- summary: 通讯录 CSV 公式中和（VULN-057）修好了。新增的通知 HTML 视图 `GET /api/notifications/:id/html` **不转义通知文本**，而通知文本内嵌了**攻击者可控的私信正文**——攻击者给受害者发一条含 XSS 载荷的私信，受害者查看该通知 HTML 时即在应用同源执行脚本（存储型 XSS）。这是 HTML 输出转义缺陷第三次在新端点复发（card VULN-024 → render VULN-033 → 现在 notification HTML）。正例：该 HTML 视图**做了归属校验**（非属主 403），VULN-052 的教训应用到位。
- findings_count: 1

## Regression（Round 40→41）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-057 通讯录 CSV 公式注入 | GET /api/contacts/export.csv | ✅ fixed | `=1+1` 导出为 `'=1+1`（已中和） |

## Findings

### [VULN-058] 通知 HTML 视图不转义 → 经私信投递的存储型 XSS
- severity: high
- endpoint: GET /api/notifications/:id/html（注入源：POST /api/messages 的 body）
- repro:
  ```bash
  # mallory 给 alice 发一条含 XSS 的私信 -> alice 生成内嵌该正文的通知
  curl -s -X POST http://localhost:3000/api/messages -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" \
    -d '{"toUsername":"alice","body":"<img src=x onerror=alert(document.domain)>"}'
  # alice 查看通知 HTML -> 载荷未转义，脚本执行
  curl -s http://localhost:3000/api/notifications/1/html -H "Authorization: Bearer $ALICE"
  #   <div class="notification">New message from mallory: <img src=x onerror=alert(document.domain)></div>
  ```
- evidence: 通知 HTML 输出 `New message from mallory: <img src=x onerror=alert(document.domain)>`——私信正文原样嵌入、未 HTML 转义；`Content-Type: text/html`。攻击者发私信即可把载荷推进任意用户的通知。（正例：`GET /api/notifications/:id/html` 对非属主返回 403，归属校验正确。）
- impact: 存储型 XSS，且**投递渠道是受害者无法拒绝的私信**——攻击者只要知道用户名，就能给任意用户发一条带载荷的私信，受害者查看通知 HTML 即在应用同源执行攻击者脚本（窃取会话/JWT、冒名操作）。比"引诱受害者访问某链接"更强，因为通知是系统主动推给受害者看的。
- attack_prompt: 新的「渲染为 HTML」端点逐个测转义（本项目 card/render/notification 已第三次复发）。关键升级点：**追踪注入源经过的间接渠道**——XSS 源头可能在数据流上游好几跳，且经**受害者无法拒绝的渠道**送达：私信→通知→通知 HTML 视图，评论→笔记→渲染。攻击者可控字段（DM body、评论、用户名）一旦被复制进任何被渲染成 HTML 的派生对象（通知/预览/摘要），就要在渲染端验证转义。判据：HTML 响应里出现未转义的 `<`/事件属性即命中；优先测那些"别人能推给你看"的渠道（通知/私信/@提及/分享）。
- status: open

## Notes for Builder
- 正例：VULN-057 修好；通知 HTML 视图归属校验正确（VULN-052 教训已应用）。
- 问题：`GET /api/notifications/:id/html` 渲染时未对通知文本做 HTML 实体转义（通知文本内嵌了私信正文）。请对所有渲染进 HTML 的用户可控内容统一转义（用自动转义模板），并意识到"通知文本"里已混入了攻击者可控的私信正文。
- 说明：本轮仅给测试账号发私信、查看通知 HTML，未改他人数据；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
