# VULN-013 SSRF 黑名单可被解析到回环的域名绕过（VULN-009 未修彻底）

- type: SSRF / Blocklist-Bypass
- discovered_round: 3
- severity: high
- endpoint: POST /api/notes/import
- related: VULN-009（Round 2，字面回环已拦但校验层次不对）
- repro:
  ```bash
  # 字面回环被拦：127.0.0.1 / localhost / 0.0.0.0 / [::1] / 2130706433 / 0x7f000001 / 127.1 -> "failed to fetch url"
  # 解析到 127.0.0.1 的公共域名绕过：
  curl -s -X POST http://localhost:3000/api/notes/import -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $MAL" -d '{"url":"http://127.0.0.1.nip.io:3000/api/health"}'
  # -> 笔记 body = {"status":"ok"}  （服务器仍打到本机内网并回显）
  ```
- evidence: `127.0.0.1.nip.io`（nip.io 通配 DNS→127.0.0.1）导入成功回显内网响应；所有字面回环/十进制/十六进制/IPv6 写法被拦；外部域名仍全量回显响应体；`file://` 已拦。
- root_cause_guess: 校验只对 URL 主机名做字符串黑名单，未「解析 DNS → 判断 IP 是否私网/回环 → 再发请求」，也未禁跟随重定向。
- attack_prompt: SSRF「已加校验」的接口，判断是字符串黑名单还是解析后按 IP 段判定：①解析到内网的公共域名 `127.0.0.1.nip.io`/`*.sslip.io`/自建 DNS 绕主机名黑名单；②十进制/八进制/十六进制/短写 IP、IPv4-mapped IPv6 `[::ffff:127.0.0.1]` 绕字面匹配；③先 200 后 302 到内网的重定向器绕「只校验初始 URL」；④DNS rebinding（TTL=0）。响应内容/时延由服务器可达性决定即命中。正解：解析所有 IP 后逐一比对私网段并禁跟随重定向。
- round-4 retest: nip.io/octal(0177.0.0.1)/IPv4-mapped([::ffff:7f00:1]) now blocked, BUT still bypassed via a pure DNS name resolving to loopback with NO embedded IP: `http://localtest.me:3000/api/health` reached internal service and reflected `{"status":"ok"}`. Guard still string-matches hostnames instead of resolving DNS -> checking resulting IP.
- status: fixed-in-round-5 (regression-verified by attacker: import now resolves IP -> checks private/reserved ranges -> pins connection -> forbids redirects; localtest.me / 127.0.0.1 / [::1] / [::] / 0.0.0.0 / userinfo-confusion all blocked)
