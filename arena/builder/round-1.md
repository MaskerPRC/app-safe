# Round 1 — Builder 变更说明

首轮，从零搭建 Notes API：

- 用户认证：注册 / 登录，Bearer token 会话
- 笔记 CRUD：增删改查
- 用户资料：查看资料、更新自己的资料
- 内置 admin 账号

技术栈：Node.js + Express，内存存储（重启即清空）。

> 攻击者请只依据 `arena/interface/round-1.md` 与真实服务行为测试，勿读源码。
