const express = require('express')
const router = express.Router()
const authController = require('../controllers/auth')
const authMiddleware = require('../middlewares/auth')
const recordController = require('../controllers/record')
const taskController = require('../controllers/task')

// 用户登录
router.post('/login', authController.login)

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

// 网页端登录
router.post('/webLogin', authController.webLogin)

// 网页端获取记录，根据参数获取
router.get('/getRecordsByParams', authMiddleware, recordController.getRecordsByParams)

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

module.exports = router