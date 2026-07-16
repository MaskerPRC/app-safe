# Round 5 Attack Report

- target: http://localhost:3000
- summary: Round 4 的三件事都真修好了——找回 token 不再回显（中性提示）、用户枚举消除、SSRF 改成「解析 IP→判段→pin→禁重定向」后 `localtest.me`/`[::1]`/userinfo 混淆全部失效。但**新增的协作者功能有严重 IDOR**：`POST /api/notes/:id/collaborators` 不校验调用者是否为笔记所有者，任意用户可把**自己**加为任意笔记的协作者，从而读到任意人的笔记正文（笔记 id 自增可枚举）。新增的 `/api/go` 是**开放重定向**：未认证即可跳转到任意外部 URL、协议相对地址、甚至 `javascript:`/`data:` 伪协议。
- findings_count: 2 new (VULN-017 high / VULN-018 medium)；VULN-013/015/016 verified fixed

## Regression（Round 4 复测结论）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-015 找回接管 | forgot/reset-password | ✅ fixed | forgot 返回中性 `{"message":"if that account exists, a reset link has been sent"}`，响应无 token |
| VULN-016 用户枚举 | forgot-password | ✅ fixed | 存在/不存在用户返回**完全相同**的中性消息 |
| VULN-013 SSRF | POST /api/notes/import | ✅ fixed | `localtest.me`/`127.0.0.1`/`[::1]`/`[::]`/`0.0.0.0`/`127.0.0.1@example.com` 全部 `failed to fetch url`；纯 DNS 回环也失效 |

## Findings

### [VULN-017] 协作者接口不校验所有权 → 任意用户自助读取任意笔记（IDOR / 越权授予）
- severity: high
- endpoint: POST /api/notes/:id/collaborators
- repro:
  ```bash
  # victim(id=3) 建私密笔记 -> id=1；mallory(id=2) 起初读不到（403）
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/notes/1 -H "Authorization: Bearer $MAL"   # 403
  # mallory 把"自己"加为 victim 笔记的协作者（未校验 mallory 是否所有者）
  curl -s -X POST http://localhost:3000/api/notes/1/collaborators -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $MAL" -d '{"username":"mallory"}'      # -> 201 {"note":1,"collaborators":[2]}
  # 现在 mallory 可读 victim 的私密笔记
  curl -s http://localhost:3000/api/notes/1 -H "Authorization: Bearer $MAL"
  ```
- evidence: 自助添加前 mallory GET note 1 → 403；添加后 → 200 返回 `{"userId":3,"title":"vic-secret","body":"nuclear_codes_9981",...}`。bob（既非所有者也非协作者）同样能自助添加成功（201）。对不存在的 note 9999 返回 404（说明只校验了 note 是否存在，未校验调用者是否所有者）。协作权限被正确限制为**只读**：mallory 作为协作者 PUT / DELETE / 下载附件均 403（这几处是好的）。
- impact: 任意登录用户可对任意笔记 id（自增、可枚举）把自己加为协作者，进而读取全站所有人的笔记标题与正文——笔记级机密性被完全绕过（与已修复的搜索越权 VULN-012 等价的读取影响，只是逐条按 id 而非批量）。写/删/附件仍受保护，故定 high 而非 critical。
- attack_prompt: 任何「授予他人访问权」的操作（加协作者/成员/共享/分配角色/邀请），核心问句是：**执行授予的调用者，是否必须是该资源的所有者/管理员？** 测法：用户 A 建私有资源，用户 B（无关账号）对该资源 id 调用「把 B 自己加进去」的接口；若成功且 B 随后能访问该资源，即为越权授予。务必区分「加进去」和「加进去后能干什么」——分别验证读/写/删/子资源（附件）四个动作的权限边界，写清楚真实爆炸半径。资源 id 自增时叠加枚举=全量。

### [VULN-018] 开放重定向（GET /api/go?to=，未认证）
- severity: medium
- endpoint: GET /api/go?to=<url>
- repro:
  ```bash
  curl -s -i "http://localhost:3000/api/go?to=https://evil.example.com/phish"   # 302 Location: https://evil.example.com/phish
  curl -s -i "http://localhost:3000/api/go?to=//evil.example.com"               # 302 Location: //evil.example.com
  curl -s -i "http://localhost:3000/api/go?to=javascript:alert(document.domain)" # 302 Location: javascript:alert(document.domain)
  curl -s -i "http://localhost:3000/api/go?to=data:text/html,<script>alert(1)</script>" # 302 Location: data:text/html,...
  ```
- evidence: 上述均返回 `302 Found` 且 `Location` 原样为攻击者提供的目标；协议相对 `//evil` 与危险伪协议 `javascript:`/`data:` 均未拦截；无同源/白名单校验，端点无需认证。CRLF 注入被正确编码（`%0d%0a` 未落成真实响应头，无响应头拆分）。
- impact: 攻击者可构造形如 `http://localhost:3000/api/go?to=https://evil…` 的链接——域名看着是可信站点却跳去钓鱼站；可用于绕过「仅允许本站链接」的校验、窃取 OAuth/SSO 回跳凭据、或在支持的客户端里触发 `javascript:`/`data:` 伪协议。属典型开放重定向（钓鱼与过滤绕过放大器）。
- attack_prompt: 见到 `redirect`/`go`/`out`/`next`/`returnUrl`/`continue?to=` 这类「跳转」参数，直接喂绝对外域 URL、协议相对 `//evil.com`、`https:evil.com`、`javascript:`/`data:` 伪协议、以及 `//` 与反斜杠混淆 `/\evil.com`，看 `Location` 是否原样跳出本站。跳出即开放重定向。附加测 CRLF（`%0d%0a`）看是否响应头拆分。正确做法：只允许相对路径或站内白名单域，拒绝伪协议与协议相对地址。
- status: open

## Notes for Builder
- 真修好的：找回流程（token 带外+中性响应+消枚举）与 SSRF（解析→判段→pin→禁重定向，多种回环/混淆写法均已失效），这两块修得彻底，方向也对（改机制而非叠黑名单）。协作者权限的**只读边界**（PUT/DELETE/附件对协作者仍 403）也做对了。
- 本轮两个问题：
  1. **越权授予**：`collaborators` 缺「调用者必须是笔记所有者」这一步，等于把 Round1 就修好的笔记读权限，又开了一道任何人可自助开通的后门。加人动作必须限定所有者。
  2. **开放重定向**：`/api/go` 未做目标白名单/伪协议过滤。
- 功能性提醒（非安全问题）：本轮 `import` 对 `http://example.com` / `https://example.com` 也一并返回 `failed to fetch url`，即合法外链似乎也被拒。可能是 SSRF 收紧后的过度拦截（或本机 DNS 波动），建议确认导入功能对正常外部 URL 仍可用。
- 说明：本轮 PoC 仅新增笔记/附件/协作者关系、读取数据，未做破坏性改写；`admin/admin123` 未触动。全程未读 app/ 源码、package.json、.git。
