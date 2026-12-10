const Task = require('../models/Task')
const User = require('../models/User')

const TaskTypeDict = [
    { id: 0, name: '加工' },
    { id: 1, name: '方案' },
    { id: 2, name: '图纸' },
    { id: 3, name: '调试' },
    { id: 4, name: '运营' }
]

const statusDict = [
    { id: 0, name: '待分配' },
    { id: 1, name: '进行中' },
    { id: 2, name: '已完成' }
]

// 创建任务
exports.createTask = async (req, res) => {
    try {
        const { doneTime, type, taskName, star, projectName, user } = req.body
        const { userId } = req.auth

        if (!doneTime || (!type && type !== 0) || !taskName || !projectName) {
            return res.json({
                code: -1,
                msg: '请补全参数'
            })
        }
        
        const status = user ? 1 : 0
        
        const taskObj = {
            createUser: userId,
            userId: user,
            doneTime,
            star,
            type,
            projectName,
            status,
            taskName,
            typeName: TaskTypeDict.find(m => m.id === type)?.name
        }
        
        if (!user) {
            delete taskObj.userId
        }
        
        // 创建新任务
        const task = new Task(taskObj)

        await task.save()

        res.json({
            code: 0,
            data: {
                taskId: task._id,
                createdTime: task.createdTime
            }
        })

    } catch (err) {
        res.json({
            code: -1,
            msg: '任务创建失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 删除任务
exports.deleteTask = async (req, res) => {
    try {
        const { id } = req.query

        const deleteTask = await Task.findByIdAndDelete({
            _id: id
        })

        if (!deleteTask) {
            return res.json({
                code: -1,
                msg: '任务不存在，删除失败'
            })
        }

        res.json({
            code: 0,
            msg: '删除成功'
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '任务删除失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 根据任务状态获取任务
/* 
    Method: GET
    params: { status }
*/
exports.getTasksByStatus = async (req, res) => {
    try {
        let { status, startTime, endTime, projectName } = req.query
        status = Number(status)
        const start = new Date(startTime)
        const end = new Date(endTime)
        const queryConditions = {
            status,
            doneTime: { $gte: start, $lte: end }
        }
        
        if (projectName) {
            queryConditions.projectName = {
                $regex: projectName,
                $options: 'i'
            }
        }

        const tasks = await Task.find(queryConditions)
            .sort({ doneTime: 1 })
            .select("createdTime doneTime type typeName taskName status star projectName")
            .populate({
                path: 'userId',
                select: 'userName'
            })
        
        res.json({
            code: 0,
            data: tasks
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '查找任务失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 获取任务详情
/* 
    Method: GET
    params: { _id }
*/
exports.getTaskDetail = async (req, res) => {
    try {
        const { id } = req.query
        
        const task = await Task.findById(id)
        
        if (!task) {
            return res.json({
                code: -1,
                msg: '任务不存在'
            })
        }

        res.json({
            code: 0,
            data: task
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '获取任务详情失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 编辑任务
exports.updateTask = async (req, res) => {
    try {
        const { status, id, user, doneTime, projectName, taskName, type, star } = req.body
        const { userId } = req.auth

        const currentUser = await User.findById(userId)
        
        const task = await Task.findById(id)

        if (!task) {
            return res.json({
                code: -1,
                msg: '任务不存在'
            })
        }

        if (status === 1) {
            if (!user || !doneTime) {
                return res.json({
                    code: -1,
                    msg: '请将执行人和时间节点参数补全'
                })
            }
            if (task.status === 2) {
                return res.json({
                    code: -1,
                    msg: '当前任务状态不能分配'
                })
            }
        }

        if (status === 0 && task.status !== 1 && task.status !== 0) {
            return res.json({
                code: -1,
                msg: '当前任务状态不能退回至待分配'
            })
        }

        if (status === 2) {
            if (task.status !== 1) {
                return res.json({
                    code: -1,
                    msg: '当前任务状态不能完成'
                })
            }
            if (!currentUser.employee) {
                return res.json({
                    code: -1,
                    msg: '当前登录用户无权限完成任务'
                })
            }
        }

        const updateObj = {
            status,
            userId: user,
            doneTime,
            type,
            taskName,
            projectName,
            star,
            typeName: TaskTypeDict.find(m => m.id === type)?.name
        }
      
        
        let updateTask
        
        if (status === 0) {
            updateTask = await Task.findByIdAndUpdate(
                id,
                {
                    $set: { status: updateObj.status, doneTime: updateObj.doneTime, type, taskName, projectName, star, typeName: TaskTypeDict.find(m => m.id === type)?.name },
                    $unset: { userId: '' }
                },
                { new: true }
            )
        } else {
            updateTask = await Task.findByIdAndUpdate(
                id,
                {
                    $set: updateObj
                },
                { new: true }
            )
        }
        
        

        res.json({
            code: 0,
            data: {
                data: updateTask
            }
        })

    } catch (err) {
        res.json({
            code: -1,
            msg: '更新任务失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}