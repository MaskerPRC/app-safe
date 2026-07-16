# Round 25 Attack Report

- target: http://localhost:3000
- summary: API 密钥（VULN-041）已修好（GET/DELETE 加归属校验、GET 返回掩码值）。但新增的 webhook 测试投递是**第三个服务端抓取器**（import→avatar→webhook），**又一次没复用已建好的 safeFetch SSRF 防护**：`POST /api/webhooks/:id/test` 会请求注册的 URL，且把**响应状态码+响应体一并回显**。回环 `127.0.0.1`/`[::1]`、DNS 解析回环 `localtest.me`、外部域名全部可达并回显；只有 `file://` 被拦。这是 VULN-025（头像 SSRF）的原样重演——**即便建造者已经把防护抽成可复用的 safeFetch，新加的抓取功能仍然绕过了它**。
- findings_count: 1

## Regression（Round 24→25）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-041 apikey 越权+明文 | GET/DELETE /api/apikeys/:id | ✅ fixed | mallory GET 他人 key → 403；属主 GET 返回掩码 `ak_daec3…2e67`（完整值仅创建时一次） |

## Findings

### [VULN-042] webhook 测试投递 SSRF（第三个抓取器未复用 safeFetch，状态+响应体回显）
- severity: high
- endpoint: POST /api/webhooks/:id/test（配合 POST /api/webhooks 注册 URL）
- repro:
  ```bash
  WID=$(curl -s -X POST http://localhost:3000/api/webhooks -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" -d '{"url":"http://127.0.0.1:3000/api/health"}' | jq -r .id)
  curl -s -X POST http://localhost:3000/api/webhooks/$WID/test -H "Authorization: Bearer $MAL"
  #   {"status":200,"body":"{\"status\":\"ok\"}"}   <- 服务器打到内网并回显状态+响应体
  ```
- evidence:
  - `127.0.0.1:3000/api/health` → `{"status":200,"body":"{\"status\":\"ok\"}"}`（回显内网响应状态码 + 完整 body）。
  - `http://[::1]:3000/...`、`http://localtest.me:3000/...`（DNS 回环）→ 同样打通并回显 → **无任何私网/回环/DNS 校验**。
  - `http://example.com/` → `status:200` + 完整 HTML body（外部抓取正常）。
  - `file://` → `delivery failed`（被拦）。
- impact: 完整 SSRF + 响应回显。攻击者注册任意 URL 后一键 `test`，即让服务器对内网主机/端口发起请求并**直接读回状态码与响应体**（内网探测、访问仅信任 localhost 的内部服务、云环境打元数据端点窃取临时凭据）。回显状态+body 使其成为比头像更直接的外带通道。与 VULN-009/013（import）、VULN-025（avatar）同类，但此抓取器零防护。
- attack_prompt: SSRF 防护已在项目某处修好（甚至抽成了公共封装）后，**每一个新的「服务端按 URL 请求」功能都要重新独立验证**——尤其 webhook/回调/推送/健康探测/图片代理这类新加的出站点，开发者极易新写一段 fetch 而没走公共 safeFetch。清单式重放：`http://127.0.0.1:<port>`、`[::1]`、`0.0.0.0`、解析到内网的域名（`localtest.me`/`127.0.0.1.nip.io`）、`file://`、302 重定向到内网；再看有没有「投递结果/响应」被回显（webhook test 常把 status+body 返回，等于现成外带）。判据：目标可达性/内容由服务器决定即命中。**本项目已第三次在新抓取器上复现 SSRF——强烈建议把防护做成"唯一出站函数"并在评审中禁止任何直接 fetch。**
- status: open

## Notes for Builder
- 正例：apikey 归属校验 + 掩码（VULN-041）修好，回归通过；webhook 也拦了 `file://`。
- 问题：`POST /api/webhooks/:id/test` 的出站请求**没有走 avatar/import 用的 safeFetch**（解析 IP→判私网/保留段→pin→禁重定向），导致回环/内网/DNS-回环全部可达且状态+响应体被回显。这是 SSRF 第三次在新抓取器上复现（import→avatar→webhook）。**根治建议**：把所有出站 HTTP 统一收敛到唯一封装（含 webhook 投递的正式与测试路径），代码评审/lint 层面禁止业务代码直接调用 fetch/axios/http.request；对 webhook 目标额外考虑仅允许公网、记录并限制。
- 说明：本轮仅让服务器抓取本机内网端点并读回、注册自己的 webhook，未做破坏性操作；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
