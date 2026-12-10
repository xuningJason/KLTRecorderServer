# 前后端发布

## 分开发布（2026-12-10）
- 双击 deploy-frontend.bat：只构建、上传、备份和更新前端，不检查或重启 PM2，不修改后端文件。
- 双击 deploy-backend.bat：只检查、上传、备份和更新后端，不构建或修改前端。
- deploy.bat 保留前后端一起发布；也可传 -Scope frontend 或 -Scope backend。
- 只打包测试：`./deploy-frontend.bat -PackageOnly` 或 `./deploy-backend.bat -PackageOnly`，均不连接生产服务器。
- 新版本将范围保存在服务器发布目录的 scope 文件中，手动及自动回滚按该范围执行。传给回滚命令的 -Scope 不会覆盖发布记录。旧发布使用旧目录内的 remote.sh，保持旧行为。
- 以下通用流程只对选中部分执行；仅前端发布不重启后端，依赖一致性检查仅用于后端。拆分版本已做语法检查，真实发布及回滚仍待验证。

在 G:\KLTRecorderServer 双击 deploy.bat，或在 PowerShell 执行 `./deploy.bat`，将真实发布到生产。本次仅制作脚本，尚未执行生产发布。

## 前提与范围
- 本机有 Node/npm、Windows OpenSSH 的 ssh/scp 和 tar，前端位于后端的同级 CRTRecorderFrontend，依赖已安装。
- SSH：root@8.148.65.40:22；密钥为用户目录 .ssh/klt_deploy。须已验证并保存主机指纹。脚本不接受未知主机指纹。
- 加密密钥可能在连接、上传、执行时多次询问口令；不保存口令。可自行使用 ssh-agent 缓存。
- 后端目录 /www/wwwroot/server/KLTRecorderServer，PM2_HOME=/root/.pm2，进程 KLTRecorderServer；Node 路径固定 v22.13.0，升级后需同步 remote.sh。
- 前端目录 /www/wwwroot/www.currentbots.com/administration。
- 发布当前工作区内容，含未提交修改。后端只上传 app.js、package.json、controllers、models、routes、middlewares、utils；保留生产 config、.env、node_modules，不运行数据库迁移，不改 Nginx 或其他服务。
- 当前配置代码存在硬编码数据库凭据，勿复制到文档或发布日志。后续配置改造需要单独安排；此脚本刻意不上传 config。
- 若依赖声明与生产不同，脚本在覆盖文件前停止，需另行处理依赖安装。当前脚本不是首次安装服务器工具。

## 用法
```powershell
# 只构建和打包，不连接服务器
./deploy.bat -PackageOnly
# 实际发布
./deploy.bat
# 将前后端恢复到指定发布之前（ID 从发布输出获取）
./deploy.bat -Rollback 20261210-120000-1234abcd
```

本地包在 .deploy-artifacts/<ID>，生产包和备份在 /www/klt-deploy/releases/<ID>，不会自动删除旧备份。手动回滚会覆盖当前受管理代码和前端目录，选择 ID 前需确认它对应的版本。

## 发布及故障处理
先检查后端语法、构建前端，再上传。服务器加排他锁，校验 PM2 入口和依赖声明，备份受管理后端文件及完整前端目录，然后更新代码、重启指定进程。前端保留旧散列资源以兼容已打开页面。
检查后端未登录接口是否返回 401，以及经本机 Nginx HTTPS 返回的首页是否与新 index.html 完全一致、代理 API 是否返回 401；失败会尝试自动恢复备份。此检查不代表数据库读写、登录及发票业务已验证，发布后仍需登录检查。
这是原目录更新，后端 fork 模式重启期间会短暂停机，非零停机部署。断电、SSH 会话中断或进程被强杀不能保证自动回滚；重新连接后按输出 ID 手动回滚。若依赖校验失败，还没有生成 backup.ready，不能对该 ID 回滚。
若显示 ROLLBACK FAILED，通过宝塔检查指定备份目录和 PM2 日志，勿继续重复发布。

## 验证状态
已完成 PowerShell 解析、Bash 语法检查。尚未执行完整构建打包、远程发布或真实回滚测试。
