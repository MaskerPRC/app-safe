# VULN-041 GET/DELETE /api/apikeys/:id 无归属校验 + 返回完整密钥 → 窃取他人 API 密钥 → 账号接管

- type: Broken-Access-Control / IDOR / Credential-Exposure / Account-Takeover
- discovered_round: 24
- severity: critical
- endpoint: GET /api/apikeys/:id ; DELETE /api/apikeys/:id
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/apikeys -H 'Content-Type: application/json' -H "Authorization: Bearer $ALICE" -d '{"name":"ci2"}'
  STOLEN=$(curl -s http://localhost:3000/api/apikeys/<alice key id> -H "Authorization: Bearer $MAL" | jq -r .key)
  curl -s http://localhost:3000/api/notes -H "Authorization: Bearer $STOLEN"    # alice 私密笔记 -> 接管
  curl -s -X DELETE http://localhost:3000/api/apikeys/<alice key id> -H "Authorization: Bearer $MAL"   # 200 吊销他人 key
  ```
- evidence: mallory GET alice key → 200 返回完整 `key:ak_...`；用该 key 打 GET /api/notes → 返回 alice 私密笔记(userId:2)=接管；DELETE 他人 key → 200。GET 每次都返回完整密钥（非一次性）。
- root_cause_guess: apikeys/:id 的 GET/DELETE 未校验 key.userId===req.user.id；且响应含明文 key。
- attack_prompt: 「凭据/密钥/令牌管理」子系统（api keys/tokens/webhook secrets/OAuth client secrets）用两条更严尺子：①GET/LIST 是否仅创建时一次性返回明文、之后只返回掩码（ak_****）——每次 GET 吐完整值即泄露面极大；②GET/DELETE /:id 是否严格校验归属——用 B 读/删 A 的凭据 id，成功即窃取/吊销。凭据类 IDOR 不是「读到别人数据」而是「拿到别人身份」：验证偷到的 key 能否当 Authorization 用（打只有对方能访问的端点确认接管）。判据：非属主能取得可用凭据值即 critical。
- status: fixed-in-round-25 (regression-verified by attacker: cross-user GET /api/apikeys/:id -> 403; owner GET returns masked key ak_daec3…2e67, full value only at creation)
