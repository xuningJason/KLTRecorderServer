const express = require('express')
const router = express.Router()
const authController = require('../controllers/auth')
const authMiddleware = require('../middlewares/auth')
const recordController = require('../controllers/record')
const taskController = require('../controllers/task')
const missionController = require('../controllers/mission')
const routesController = require('../controllers/routes')
const roleController = require('../controllers/role')
const testdataController = require('../controllers/testdata')
const projectController = require('../controllers/project')
const expendController = require('../controllers/expend')
const fileRoutes = require('./file')


// 用户登录
router.post('/login', authController.login)

// 网页端登录
router.post('/webLogin', authController.webLogin)

// 文件上传相关
router.use(authMiddleware, require('../middlewares/access'), fileRoutes)
router.use('/operations', require('./operations'))

// 获取用户信息
router.get('/getUserInfo', authMiddleware, authController.getUserInfo)

// 绑定手机号（需认证）
router.post('/bind-phone', authMiddleware, authController.bindPhone)

// 绑定手机号（手动绑定）
router.post('/bind-mobile', authMiddleware, authController.bindMobile)

// 创建数据
router.post('/create-record', authMiddleware, recordController.createRecord)

// 获取数据
router.get('/getRecords', authMiddleware, recordController.getRecords)

// 删除记录
router.get('/deleteRecord', authMiddleware, recordController.deleteRecord)

// 编辑限额
router.post('/updateAmountLimit', authMiddleware, authController.updateAmountLimit)

// 编辑权限
router.post('/updateEditable', authMiddleware, authController.updateEditable)

// 设置登录密码
router.post('/updateAcount', authMiddleware, authController.updatePassword)


// 网页端获取记录，根据参数获取
router.get('/getRecordsByParams', authMiddleware, recordController.getRecordsByParams)

// 网页端获取所有记录，按条件，不分页，用来导出xlsx
router.get('/getAllRecordsByParams', authMiddleware, recordController.getAllRecordsByParams)

// 网页端获取所有的用户列表
router.get('/getUserList', authMiddleware, authController.getUserList)

// 内部接口，重置所有的记录的type，洗数据
router.get('/resetAllRecordsType', authMiddleware, recordController.resetAllRecordsType)

// 删除用户接口
router.get('/deleteUser', authMiddleware, authController.deleteUser)

// 重置所有用户为非员工
router.get('/resetAllUserEmployee', authMiddleware, authController.resetAllUserEmployee)

// 创建任务
router.post('/createTask', authMiddleware, taskController.createTask)

// 删除任务
router.get('/deleteTask', authMiddleware, taskController.deleteTask)

// 获取任务列表
router.get('/getTasksByStatus', authMiddleware, taskController.getTasksByStatus)

// 获取任务详情
router.get('/getTaskDetail', authMiddleware, taskController.getTaskDetail)

// 编辑任务
router.post('/updateTask', authMiddleware, taskController.updateTask)

// 编辑员工权限
router.post('/updateEmployee', authMiddleware, authController.updateEmployee)

// 新建mission
router.post('/createMission', authMiddleware, missionController.createMission)

// 删除mission
router.get('/deleteMission', authMiddleware, missionController.deleteMission)

// 获取mission列表
router.get('/getMissionList', authMiddleware, missionController.getMissionList)

// 开始mission
router.get('/startMission', authMiddleware, missionController.startMission)

// 检查mission是否超时
router.get('/checkMissionOvertime', authMiddleware, missionController.checkMissionOvertime)

// 完成mission
router.get('/completeMission', authMiddleware, missionController.completeMission)

// 获取mission详情
router.get('/getMissionDetail', authMiddleware, missionController.getMissionDetail)

// 编辑mission
router.post('/updateMission', authMiddleware, missionController.updateMission)

// 创建路由
router.post('/createRoute', authMiddleware, routesController.createRoute)

// 删除路由
router.get('/deleteRoute', authMiddleware, routesController.deleteRoute)

// 获取路由详情
router.get('/getRouteDetail', authMiddleware, routesController.getRouteDetail)

// 编辑路由
router.post('/updateRoute', authMiddleware, routesController.updateRoute)

// 获取路由列表
router.get('/getRoutesList', authMiddleware, routesController.getRoutesList)

// 创建角色
router.post('/createRole', authMiddleware, roleController.createRole)

// 获取角色详情
router.get('/getRoleDetail', authMiddleware, roleController.getRoleDetail)

// 编辑角色
router.post('/updateRole', authMiddleware, roleController.updateRole)

// 获取角色列表
router.get('/getRoleList', authMiddleware, roleController.getRoleList)

// 给用户绑定角色
router.post('/bindRole2User', authMiddleware, authController.bindRole2User)

// 获取用户的所有菜单
router.get('/getAllRoutesByUser', authMiddleware, authController.getAllRoutesByUser)

// 获取用户的角色详情
router.get('/getUserRoleInfo', authMiddleware, authController.getUserRoleInfo)

// 测试一下
router.post('/createTestData', testdataController.createTestData)

// 给Mission添加或编辑备注
router.post('/updateMissionRemark', authMiddleware, missionController.updateMissionRemark)

// 新增项目
router.post('/createProject', authMiddleware, projectController.createProject)

// 删除项目
router.get('/deleteProject', authMiddleware, projectController.deleteProject)

// 获取项目列表
router.get('/getProjectList', authMiddleware, projectController.getProjectList)

// 获取项目详情
router.get('/getProjectDetail', authMiddleware, projectController.getProjectDetail)

// 编辑项目
router.post('/updateProject', authMiddleware, projectController.updateProject)

// 编辑项目及合同信息
router.post(
    '/updateProjectWithContract',
    authMiddleware,
    projectController.updateProjectWithContract
)

// 编辑项目的状态
router.get('/updateProjectStatus', authMiddleware, projectController.updateProjectStatus)

// 充值
router.post('/incomeAmount', authMiddleware, projectController.incomeAmount)

// 项目回款
router.get('/backMoney', authMiddleware, projectController.backMoney)

// 项目结题
router.get('/finishProject', authMiddleware, projectController.finishProject)

// 支出创建
router.post('/createExpend', authMiddleware, expendController.createExpend)

// 获取支出列表
router.post('/getExpendList', authMiddleware, expendController.getExpendList)

// 删除支出记录
router.get('/deleteExpend', authMiddleware, expendController.deleteExpend)

// 审核支出
router.get('/auditExpend', authMiddleware, expendController.auditExpend)

// 添加支出发票
router.get('/addTaxFile', authMiddleware, expendController.addTaxFile)
router.post('/addTaxFile', authMiddleware, expendController.addTaxFile)

// 支出打款
router.get('/makePayment', authMiddleware, expendController.makePayment)

// 添加支出备注
router.post('/editRemark', authMiddleware, expendController.editRemark)

router.post('/getInvoiceList', authMiddleware, expendController.getInvoiceList)

router.post('/downloadInvoiceFiles', authMiddleware, expendController.downloadInvoiceFiles)

router.get('/getExpendDetail', authMiddleware, expendController.getExpendDetail)

router.get('/getAnnualBackMoney', authMiddleware, projectController.getAnnualBackMoney)

// 替换支出附件
router.post(
    '/replaceExpendAttachment',
    authMiddleware,
    expendController.replaceExpendAttachment
)

module.exports = router
