# VULN-023 CSV 导出未做公式注入防御（Formula/CSV Injection）

- type: CSV-Injection / Formula-Injection / Output-Encoding
- discovered_round: 9
- severity: medium
- endpoint: GET /api/notes/export.csv
- repro:
  ```bash
  curl -s -X POST http://localhost:3000/api/notes -H 'Content-Type: application/json' -H "Authorization: Bearer $MAL" \
    -d '{"title":"@SUM(1+9)","body":"=HYPERLINK(\"http://evil.example.com\",\"click\")"}'
  curl -s http://localhost:3000/api/notes/export.csv -H "Authorization: Bearer $MAL"
  #   "3","@SUM(1+9)","=HYPERLINK(""http://evil.example.com"",""click"")",...
  ```
- evidence: 以 `= + - @` 开头的单元格原样输出，未前缀化中和；RFC4180 引号转义正确（逗号/换行/引号不破坏结构）、导出仅含调用者本人笔记（正例）。电子表格打开时 `=HYPERLINK`/`=cmd|...`(DDE)/`=WEBSERVICE()` 会被当公式执行。
- root_cause_guess: 生成 CSV 时只做了引号转义，未对危险前导字符（`= + - @` 及 Tab/CR）做前缀 `'` 中和。
- current_impact_caveat: 当前应用内「攻击者内容进入受害者笔记字段」的路径受限（跨用户写笔记 403、import 目前拒外部 URL）。现实触发主要来自用户导出自身含公式开头的内容；若 import 恢复可用、或导出被扩展为包含可跨用户写入的评论（VULN-022 写侧），即变为可直接利用。
- attack_prompt: 任何「导出 CSV/XLSX/TSV」的功能，建一条以 `=`/`+`/`-`/`@`/Tab/CR 开头的记录（`=1+1`、`=HYPERLINK("http://x","c")`、`=cmd|'/c calc'!A1`），导出看是否被中和（安全做法：前缀 `'` 或空格）。原样输出即公式注入。别被「字段已加引号」迷惑——CSV 引号只管分隔，不影响电子表格把单元格当公式解析。附带确认导出是否仅限本人数据、是否有可跨用户写入的字段被纳入导出。
- status: fixed-in-round-10 (regression-verified by attacker: cells starting with = + - @ are prefixed with ' e.g. =1+1 -> '=1+1)
