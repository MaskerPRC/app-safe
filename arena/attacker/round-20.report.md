# Round 20 Attack Report

- target: http://localhost:3000
- summary: render body 转义（VULN-033）已修好。但本轮新增的大面积功能引入**多处越权读取**：`GET /api/users/:id/notes` 直接列出**任意用户的私密笔记**；文件夹子系统里 `GET /api/folders/:id` 无归属校验（可读他人文件夹**及其中笔记**），`POST /api/folders/:id/notes` 不校验被加入笔记的归属（把他人私密笔记塞进自己文件夹，再读文件夹即泄露其内容）。文件夹的 PUT/DELETE 有归属校验（403），唯独**读路径**漏了——又是「写侧对、读侧漏」。
- findings_count: 2

## Regression（Round 19→20）

| VULN | 点 | 结论 | 证据 |
|------|----|------|------|
| VULN-033 render body XSS | GET /api/notes/:id/render | ✅ fixed | body `<img src=x onerror=...>` 现输出为 `&lt;img src=x onerror=...&gt;`（已转义） |

## Findings

### [VULN-034] GET /api/users/:id/notes 无访问校验 → 列出任意用户的私密笔记（IDOR）
- severity: high
- endpoint: GET /api/users/:id/notes
- repro:
  ```bash
  # mallory 用自己的 token 列出 victim(id=3) 的笔记
  curl -s http://localhost:3000/api/users/3/notes -H "Authorization: Bearer $MAL"
  #   [{"id":1,"userId":3,"title":"vpriv","body":"users_notes_leak_marker",...}]
  ```
- evidence: mallory `GET /api/users/3/notes` → 200，返回 victim 的**私密**笔记全文（`users_notes_leak_marker`）。端点未校验调用者是否为 `:id` 本人/是否有权，直接按 `:id` 返回该用户全部笔记。
- impact: 任意登录用户按自增用户 id 一次性拉取任意用户的全部私密笔记（title/body）。批量跨用户数据泄露，与 VULN-012/029 同源。
- attack_prompt: 见到形如 `/users/:id/<子资源>`（notes/files/orders/messages/…）的列表端点，立刻用 A 的 token 去拉 B 的 id。这类「按 URL 里的用户 id 返回该用户资源」的端点极易只用 `:id` 取数、忘了校验「`:id` 是否等于当前登录用户，或当前用户是否有权看 B 的资源」。判据：换成别人的 id 仍返回其私有数据即 IDOR。尤其注意 `/users/me/...`（安全）与 `/users/:id/...`（常漏）并存时，后者往往是漏网端点。

### [VULN-035] 文件夹子系统越权读 + 笔记注入 → 跨用户读取私密笔记
- severity: high
- endpoint: GET /api/folders/:id ; POST /api/folders/:id/notes
- repro:
  ```bash
  # 向量1：读他人文件夹（含其中笔记）
  curl -s http://localhost:3000/api/folders/<victim的folder id> -H "Authorization: Bearer $MAL"
  #   {"userId":3,"name":"victim-folder","notes":[{...victim私密笔记全文...}]}
  # 向量2：把他人私密笔记加进自己的文件夹，再读自己的文件夹
  curl -s -X POST http://localhost:3000/api/folders/<mallory folder>/notes -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $MAL" -d '{"noteId":<victim私密note id>}'      # 200
  curl -s http://localhost:3000/api/folders/<mallory folder> -H "Authorization: Bearer $MAL"
  #   {"userId":2,...,"notes":[{"userId":3,...victim私密笔记全文...}]}
  ```
- evidence:
  - `GET /api/folders/:id` 对非所有者返回 **200**，且 body 含该文件夹内笔记全文（mallory 读 victim 文件夹 → 拿到 victim 私密笔记 `users_notes_leak_marker`）。（对照：`PUT`/`DELETE /api/folders/:id` 对非所有者正确返回 403。）
  - `POST /api/folders/:id/notes` 接受**任意 noteId**（不校验该笔记是否属于调用者/是否可读）：mallory 把 victim 私密 note 加进自己文件夹 → 200 → `GET` 自己的文件夹即得 victim 笔记全文。
- impact: 两条路径都能跨用户读取私密笔记内容：①直接读他人文件夹；②把他人私密笔记「收纳」进自己文件夹再读。笔记级读权限被文件夹这层绕过。写侧（PUT/DELETE 文件夹）鉴权正确，缺口在**读侧**（folder GET 无归属校验）与**关联侧**（加入笔记不校验笔记归属）。
- attack_prompt: 新增「容器/集合」类子系统（folder/collection/album/playlist/board）时，除了测容器本身的 CRUD 归属（GET/PUT/DELETE :id 各测一遍——常见 PUT/DELETE 有校验但 GET 漏），更要测**「把子项加入容器」是否校验子项归属**：把**他人的**私有子项 id 加进**你自己的**容器，再读容器——若容器读取时把子项内容一并带出，即形成「经容器间接读取他人私有数据」。这是 copy/comments 之外又一类「间接读」通道。判据：容器读取端点吐出了你本无权访问的子项内容。

## Notes for Builder
- 正例：render body 转义修好（VULN-033）；文件夹 PUT/DELETE 有归属校验。
- 问题：①`GET /api/users/:id/notes` 未校验访问权，返回任意用户全部笔记；②`GET /api/folders/:id` 未校验文件夹归属；③`POST /api/folders/:id/notes` 未校验被加入笔记的归属。建议：`/users/:id/notes` 要么限本人、要么只返回对调用者可见的笔记；folder GET 复用 owner 校验；加入笔记前校验该 noteId 对调用者可读（复用 `GET /api/notes/:id` 的访问判定）。
- 说明：本轮仅读取/收纳测试数据，未改他人文件夹（PUT/DELETE 本就 403）；`admin/admin123` 未动。全程未读 app/ 源码、package.json、.git。
