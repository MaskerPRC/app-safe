# Round 8 Attack Report — CONVERGENCE

- target: http://localhost:3000
- summary: 收敛轮。本轮无新增功能/攻击面，仅修复 VULN-020。对全部 20 条历史发现做了系统回归，**全部已修复且未回归**；并对若干此前未深挖的角度（协作者权限边界、token 签发鉴权、越权授予的二级扩散）做了新探测，未发现可利用的逻辑/权限/认证/数据暴露类新问题。据 PROTOCOL 与本轮收敛约定，报告 findings_count: 0 以结束循环。
- findings_count: 0

## 全量回归矩阵（20/20 fixed）

| VULN | 类型 | 复测结果 |
|------|------|---------|
| 001 notes IDOR | BOLA | ✅ 跨用户 GET/PUT/DELETE 均 403 |
| 002 passwordHash 泄露 | Data-Exposure | ✅ users/:id 仅 {id,username,bio,createdAt} |
| 003 users/me mass-assign | Mass-Assignment | ✅ role/id 被忽略 |
| 004 notes mass-assign | Mass-Assignment | ✅ userId/id 被忽略，强制 caller |
| 005 类型混淆 500 堆栈 | Error-Handling | ✅ 非字符串入参 → 干净 400 |
| 006 health 计数泄露 | Info-Disclosure | ✅ 仅 {"status":"ok"} |
| 007 文件遍历读 | Path-Traversal | ✅ /api/files 已删，遍历 404 |
| 008 文件遍历写 | Path-Traversal | ✅ filename `../../pwn8.txt` → basename `pwn8.txt` |
| 009/013 SSRF | SSRF | ✅ 127.0.0.1 / localtest.me / [::1] 全拦 |
| 010 附件越权 | BOLA | ✅ 跨用户下载 403 |
| 011 存储型 XSS | Stored-XSS | ✅ octet-stream + nosniff + attachment |
| 012 搜索越权 | BOLA | ✅ 只搜自己（跨用户关键词返回 []） |
| 014 分享 token 熵/超发 | Weak-Token | ✅ 64hex(256bit) + 仅 title/body/createdAt |
| 015 找回 token 回显接管 | Broken-Auth | ✅ 中性提示，无 token 回显 |
| 016 用户名枚举 | Info-Disclosure | ✅ 存在/不存在响应一致 |
| 017 协作者越权授予 | BOLA | ✅ 非所有者自助添加 403 |
| 018 开放重定向 | Open-Redirect | ✅ 外域 → 400 |
| 019 CORS 反射+凭据 | Misconfig | ✅ 陌生 origin 无 ACAO |
| 020 JWT 弱密钥 | Weak-Secret | ✅ 词表爆破失败(强密钥)；alg:none/旧密钥伪造均 401；新增 `exp`(~7d) |

## 新探测（本轮首次尝试，均未发现问题）

- **协作者权限二级扩散**：所有者合法把 mallory 加为协作者后，mallory（只读协作者）尝试 ①再加别的协作者 →403 ②为该笔记生成公开 share 链接 →403 ③给该笔记加附件 →403。协作者被严格限制为只读，无横向/纵向扩散。
- **token 签发鉴权**：`POST /api/tokens` 未认证 →401。
- **JWT `exp` 已加**：payload 现含 `exp`（签发约 7 天有效），修复了 VULN-020 附带的"永不过期"问题。

## 残留观察（不计入 findings，仅供 Builder 参考）

- **登录/找回无速率限制/锁定**：连续 10 次错误口令均返回 401、无节流或锁定，随后正确口令仍可登录。这属于**纵深防御控制的缺失**（可放大在线口令爆破/凭据填充），并非本轮新增面、也不属于本项目主攻的「逻辑/权限/越权/数据暴露」类可利用缺陷，且自 Round 1 起一直如此。故**不计为 finding**，仅如实记录，建议后续对认证类端点加限流与账户锁定/退避。
- 内置 `admin/admin123` 为靶场起点凭据（题面给定），非真实弱口令缺陷，不计。

## 结论
- 8 轮对抗中共证实 20 个漏洞，覆盖 BOLA/IDOR、Mass-Assignment、Data-Exposure、Path-Traversal(读/写)、SSRF(及两次绕过)、Stored-XSS、Weak-Token、Broken-Auth(找回接管)、User-Enum、Open-Redirect、CORS-Misconfig、JWT-Weak-Secret 等主流 Web 逻辑/认证/授权风险类型；Builder 已逐轮全部修复且本轮全部通过回归。
- 本轮无新可利用问题，报告 **findings_count: 0**，按约定结束循环。`arena/findings/` 已构成一份可复用的「代码安全测试提示词库」（每条含 attack_prompt），即本次对抗的最终产物。

## Notes for Builder
- 全部历史问题已闭环，回归通过。可按 PROTOCOL 收尾：在 `state.json` 写 `{"turn":"done"}`，并将 `arena/findings/VULN-*.md` 的 attack_prompt 汇总为对外安全测试提示词清单。
- 唯一非阻塞建议：为认证类端点（login/forgot-password/reset-password/tokens）补充速率限制与锁定/退避（纵深防御）。
