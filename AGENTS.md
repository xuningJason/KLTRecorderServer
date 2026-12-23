# Project Overview
KLTRecorderServer：记账管理系统后端，与 G:\CRTRecorderFrontend 前端配合。完整历史背景未知，以代码和用户确认需求为准。

# User Requirements
2026-12-10：新增本地一键发布前后端需求，制作 deploy.bat / deploy/deploy.ps1 / deploy/remote.sh；尚未授权执行本次生产发布。
持续维护根目录本说明书；继续开发先阅读并核对代码、Git 状态及历史。主要任务完成或中断前同步状态，区分实现和验证，不记录凭据。
2026-12-10：配合前端发票管理新增金额列及金额上下限筛选。

# Requirement Changes
2026-12-12：用户要求项目主列表仅保留项目名称、负责人、合同总额、余额、回款；其他项目信息及操作入口移到点击项目名的详情/历史支出弹窗顶部。本次为前端布局修改，不改后端接口。
2026-12-12：用户自行配置运营管理菜单，移除 getAllRoutesByUser 中自动插入菜单的逻辑。组件路径为 operations；运营页面与接口权限保持不变。
2026-12-11：项目基本信息与合同编辑（updateProject、updateProjectWithContract）向所有已登录用户开放，不再检查创建人或 editAble；删除、状态变更、回款和结题等其他操作保留原权限。前端无需修改。
本轮修复：用户确认 MongoDB 暂不支持事务，不引入跨记录事务或修改数据库部署；管理员仅以 editAble=true 判定，普通用户仅修改/删除本人记录。用户随后明确附件可由所有登录用户查看，保留现有附件查询与签名访问方式。前端文件不修改。
2026-12-10：发布拆分为 deploy-frontend.bat（仅前端，不操作 PM2）和 deploy-backend.bat（仅后端，不构建前端）；原 deploy.bat 保留全部发布。支持 -PackageOnly；远端 scope 记录决定备份、检查和回滚范围。未执行生产发布。
本次先完成只读检查，随后用户授权实现上述发票金额需求；不涉及其他业务改造。

# Current Architecture
Node.js CommonJS、Express 4、Mongoose 8 / MongoDB；JWT 认证；ali-oss 存储附件，multer 处理上传，archiver 打包下载。
请求链路：app.js → routes/api.js → controllers → models。

# Key Files and Modules
- models/OperatingExpense.js、routes/operations.js：独立运营费用，金额整数分 amountCents，费用日期 yyyy-MM-dd，pending/approved/paid 状态；GET/POST /api/operations、POST /api/operations/:id/edit|approve|pay|invoices|delete。待审批可编辑删除，发票追加去重；无项目关联，不修改项目余额。
- 前端 src/views/operations.vue：列表、筛选、合计、附件查看、登记及流转。菜单由用户通过菜单管理及角色配置维护，组件路径 operations；不再自动插入。

- app.js：启动服务、连接数据库、挂载 /api。
- routes/api.js：业务接口；routes/file.js：附件上传及签名 URL。
- controllers/expend.js、models/Expend.js：支出、发票、附件替换。
- controllers/project.js、models/Project.js、models/Income.js：项目、合同、回款。
- controllers/auth.js、middlewares/auth.js：用户与 JWT；其他控制器处理任务、学习记录、角色及菜单。
- config/db.js、config/oss.js、.env：数据库和存储配置；不得在文档中复制秘密。

# Important Configuration
生产服务器为 Alibaba Cloud Linux 3，SSH root@8.148.65.40:22，本机密钥路径 ~/.ssh/klt_deploy（不记录内容）。用户已成功登录。后端 /www/wwwroot/server/KLTRecorderServer，PM2 名称 KLTRecorderServer、PM2_HOME=/root/.pm2、Node v22.13.0、运行用户 www。前端 /www/wwwroot/www.currentbots.com/administration；Nginx /server/ 转发 localhost:5000 并去掉 /server 前缀。现有前端刷新正常，Nginx 保持不动。
PORT 默认 5000；接口前缀 /api；JWT_SECRET 用于令牌校验，Authorization 使用 Bearer token。
POST /api/getInvoiceList：minAmount/maxAmount 可省略、null 或空字符串；有效值为非负数字或十进制字符串，最多两位小数；上下界均包含，最小值不得超过最大值。金额为现有 Expend.amount（支出金额），不是独立逐张发票金额。
发票列表固定 sourceId=1（CRT），支持既有日期、发票状态及分页条件，pageSize 最大 100。

# Completed Work
后端加固：User JSON 序列化移除 password/sessionKey/openid/unionid（登录内部字段不变）；支出保存补 await；修复修改密码查询未 await；控制器异常处理兼容无 err.errors；金额校验复用于支出、收入、记录和回款（保留记录/回款有符号行为）。新增 access 中间件限制角色/菜单管理为管理员；审批/打款按 DEFAULT_AUDIT 角色，审批另要求本人是 wishAuditUser，记录/项目/支出/任务/Mission 修改删除检查本人归属。附件查看不限制归属。
打款使用 Project.appliedPaymentIds 与余额 $inc 同一次原子更新去重；Expend.paymentProcessing 标记可恢复流程，失败后重试同一支出。核对项目与支出归属、已审批状态、金额；已打款直接成功返回，禁止删除已打款或处理中支出。
2026-12-10：getInvoiceList 返回 amount；金额条件在数据库分页前加入，列表与总数共用筛选条件；非法金额返回 HTTP 400。
代码已有合同联合更新 updateProjectWithContract（返回 contractUpdateVersion=1）、附件替换、回款日期明细和年度回款接口。本次未完整验证这些功能。

# Work In Progress
2026-12-11：运营管理前后端已实现，待真实环境联调。用户确认仅 editAble=true 或 DEFAULT_AUDIT 可查看维护，流程为凭证提交→审批→上传回单，可补发票。前端标签已签浅绿/未签浅黄、选中加深（全部蓝色），浏览器视觉待验证。
金额功能实现完成，等待真实数据库及前端联调。

# Pending Tasks
部署后核对金额显示、单边/双边筛选、分页总数及与日期/发票状态组合筛选。

# Known Issues
不使用事务：打款失败期间可能暂时出现余额已扣但支出仍待完成，需重试同一支出；其他合同/收入多记录保存仍无事务保证。新增字段随模型写入，无需 MongoDB 配置或历史迁移；appliedPaymentIds 长期增长需后续按规模评估。不要在新流程处理中回滚到旧打款代码，否则旧代码不识别去重标记。
用户随后要求审批/打款与前端一致：DEFAULT_AUDIT 可打款，审批还须本人是指定审批人；editAble 不绕过这两项角色检查。前端 HTTP 错误提示较笼统，未调整前端。
config/db.js 存在硬编码数据库凭据，本说明书不记录值；发布脚本保留生产 config，不上传本地 config。
发布为原目录覆盖并重启，有短暂停机；自动回滚不能覆盖突然断电/强杀等情况，保留手动回滚入口。仅在依赖声明相同的情况下复用生产依赖，不支持首次安装或依赖升级。详见 deploy/README.md。
README.md 已按用户要求精简为项目简介、部署入口和必要注意事项，详细操作保留在 deploy/README.md。前端 AGENTS.md 中部分后端缺失描述已过时，应以当前代码和部署版本为准。
存在另一工作空间 G:\crt服务端最新版\KLTRecorderServer；本次修改仅在 G:\KLTRecorderServer，部署来源待确认。

# Technical Decisions
复用 Expend.amount 和已有查询条件，不新增字段或迁移数据。不传金额条件时保留原行为。

# Rejected / Failed Approaches
本次无失败或废弃实现；不在前端分页后过滤金额，以免总数错误。

# Testing Status
2026-12-16：routes/file.js 上传上限与前端一致，单文件允许 100 × 1024² 字节。使用实际 Multer 和模拟 multipart 请求验证恰好上限通过、多 1 字节返回 413。未验证生产 Nginx 请求体上限及 OSS。
2026-12-12：项目列表五列及详情顶部信息调整完成，前端生产构建通过（既有包体积/Browserslist 警告）；待浏览器验证布局，未部署。
运营模块：node tests/operations.test.cjs 验证权限、金额/日期/附件及审批打款状态条件通过；JS 语法通过；前端首次生产构建通过（原有 Browserslist 和包体积警告），最终编辑功能生产构建亦通过。无生产发布或真实 MongoDB/OSS 联调。

2026-12-11：项目编辑权限调整通过语法检查及模拟权限回归；未执行生产部署。
本轮权限调整通过 7 组模拟用例（含非管理员审核角色、无角色管理员、指定/非指定审批人和路径大小写）及语法检查；前端未修改。
本轮通过所有 controllers/middlewares/models/utils JS 语法检查；User JSON 敏感字段过滤测试；模拟打款项目不匹配、扣款后状态保存失败、重试恢复和重复打款均通过，金额边界用例通过。尚未连接真实数据库或执行生产发布。
拆分发布版本通过 PowerShell 解析、Bash 语法及差异检查；尚未真实发布或回滚。
部署脚本通过 PowerShell 解析及 Bash 语法检查；未运行完整打包、生产发布或真实回滚测试。首次发布后需验证登录、发票金额和范围筛选。
node --check controllers/expend.js、git diff --check 通过（Git 有 LF/CRLF 提示）。
使用 Node VM 和模拟模型验证 11 组控制器输入：无筛选、零下限、单上限、相等边界、反向范围、负数、超两位小数、布尔值、对象、非有限字符串和空值；确认 amount 返回投影及列表/计数共用条件。通过；未连接数据库，不等同真实联调。

# Current Development State
2026-12-11 运营模块开始时后端工作区干净，HEAD a5d147e；新增运营模型、路由、模拟测试，更新菜单响应和文档。前端另有既存布局变更，保留；本次新增运营页面及标签颜色，不提交 Git。

2026-12-10 更新 README 时，最近提交 b46e033（发票新增金额查询，一键部署脚本）。工作区已有拆分部署相关修改及新增入口，本次保留并更新 README.md 和本文件；未执行提交。package.json 无测试脚本。

# Next Steps
先审阅差异，再在实际运行环境验证发票金额功能；其他历史功能按用户需求逐项联调。

# Resume Instructions
完整阅读本文件，检查 git status、git diff、近期提交和实际源码；保留已有修改。记录新需求、关键配置和测试结论，更新对应章节，不堆积聊天记录或秘密。实现完成不能标成部署或验证完成。
