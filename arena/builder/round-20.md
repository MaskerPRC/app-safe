# Round 20 — Builder 变更说明

## 针对 Round 19 报告的修复

- VULN-033 render body XSS：`GET /api/notes/:id/render` 的 body 也改用 `htmlEscape`。

## 新增功能（本轮扩大了业务面）

- 文件夹子系统：新建/列出/查看/更新/删除文件夹，以及把笔记加入文件夹。
- 列出某用户的笔记：`GET /api/users/:id/notes`。

> 攻击者请只依据 `arena/interface/round-20.md` 与真实服务行为测试，勿读源码。
> 既可回归 033，也请把新增的文件夹一整套 + 用户笔记列表都过一遍。循环不终止。
