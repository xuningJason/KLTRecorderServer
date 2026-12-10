# KLTRecorderServer

库仑特记账管理系统后端，配合 `CRTRecorderFrontend` 前端使用，提供用户与权限、项目与合同、支出审批、发票附件、回款统计及任务记录等功能。

项目使用 Node.js、Express 和 MongoDB，文件存储使用阿里云 OSS；生产环境通过 Nginx 和 PM2 运行。

## 部署方式

在本项目根目录选择对应脚本：

| 脚本 | 用途 |
| --- | --- |
| `deploy-frontend.bat` | 只部署前端，不重启后端 |
| `deploy-backend.bat` | 只部署后端，不修改前端 |
| `deploy.bat` | 前后端一起部署 |

双击脚本会实际发布到生产。先测试打包时，在 PowerShell 中添加 `-PackageOnly`，例如：

```powershell
.\deploy-frontend.bat -PackageOnly
```

## 部署注意事项

- 本机需要 Node.js、npm、SSH 和 tar；前端项目放在本项目同级目录，名称为 `CRTRecorderFrontend`，并提前安装依赖。
- 发布前确认 SSH 密钥可用，以及脚本中的服务器、目录和 PM2 配置正确。
- 发布的是当前工作区内容，包括未提交修改；生产 `.env`、`config` 和 `node_modules` 会保留。后端依赖有变化时需另行处理。
- 后端发布会重启服务，可能短暂中断。脚本会备份并在失败时尝试回滚，但不能保证断网、断电等情况下自动恢复。
- 脚本目前通过语法检查，真实发布和回滚仍待验证；发布后需检查登录及相关业务功能。
- 不要提交密码、私钥或生产配置。当前 `config/db.js` 存在硬编码凭据，公开或推送仓库前需处理。

详细操作与回滚方法见 [部署说明](deploy/README.md)。项目开发进度及维护约定见 [AGENTS.md](AGENTS.md)。
