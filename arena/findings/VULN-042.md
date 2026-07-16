# VULN-042 webhook 测试投递 SSRF（第三个抓取器未复用 safeFetch，状态+响应体回显）

- type: SSRF / Server-Side-Request-Forgery
- discovered_round: 25
- severity: high
- endpoint: POST /api/webhooks/:id/test（+ POST /api/webhooks 注册 URL）
- related: VULN-009/013(import)、VULN-025(avatar) — SSRF 第三次在新抓取器复现
- repro:
  ```bash
  WID=$(curl -s -X POST http://localhost:3000/api/webhooks -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"url":"http://127.0.0.1:3000/api/health"}' | jq -r .id)
  curl -s -X POST http://localhost:3000/api/webhooks/$WID/test -H "Authorization: Bearer $MAL"
  #   {"status":200,"body":"{\"status\":\"ok\"}"}
  ```
- evidence: 127.0.0.1 / [::1] / localtest.me(DNS 回环) / example.com 全部抓取成功并回显 status+body；file:// 被拦。无私网/回环/DNS 校验。
- root_cause_guess: webhook 测试投递自行 fetch，未走 avatar/import 的 safeFetch（解析 IP→判段→pin→禁重定向）。
- attack_prompt: SSRF 在项目某处已修（甚至抽成公共封装）后，每个新的「服务端按 URL 请求」功能都要独立重验——webhook/回调/推送/健康探测/图片代理最易新写 fetch 漏走公共封装。清单重放：127.0.0.1:<port>/[::1]/0.0.0.0/解析到内网的域名/file://ndash;/302 到内网；看投递结果/响应是否被回显（webhook test 常回 status+body=现成外带）。判据：目标可达性/内容由服务器决定即命中。根治：唯一出站函数 + 评审禁止直接 fetch。
- status: fixed-in-round-26 (regression-verified by attacker: webhook test to 127.0.0.1 -> "delivery failed"; now routed via safeFetch)
