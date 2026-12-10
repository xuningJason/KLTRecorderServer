const Mission = require('../models/Mission')
const User = require('../models/User')


const StatusDict = [
    { id: 0, name: '未开始' },
    { id: 1, name: '进行中' },
    { id: 2, name: '已完成' },
    { id: 3, name: '已超时' }
]


// 创建mission
/*
*** 参数 missionName任务名   endTime节点时间
*/
exports.createMission = async (req, res) => {
    try{
        const { missionName, endTime, projectName } = req.body
        const { userId } = req.auth
        
        if (!endTime || !missionName || !projectName ) {
            return res.json({
                code: -1,
                msg: '请补全参数'
            })
        }
        
        const status = 0
        
        const missionObj = {
            createUser: userId,
            endTime,
            missionName,
            projectName,
            status,
            statusName: '未开始',
            remark: ''
        }
        
        const mission = new Mission(missionObj)
        
        await mission.save()
        
        res.json({
            code: 0,
            data: {
                missionId: mission._id,
                createdTime: mission.createdTime
            }
        })
        
    } catch(err) {
        res.json({
            code: -1,
            msg: '任务创建失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 删除mission
exports.deleteMission = async (req, res) => {
    try {
        const { id } = req.query
        const deleteMission = await Mission.findByIdAndDelete({
            _id: id
        })
        if (!deleteMission) {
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

// 根据条件获取mission列表
/*
*** 参数 状态 status  任务名 missionName 模糊匹配
*/
exports.getMissionList = async (req, res) => {
    try {
        const { status, missionName, projectName } = req.query
        let queryConditions = {}
        const pipeline = []
        if (status) {
            queryConditions.status = Number(status)
        }
        if (missionName) {
            queryConditions.missionName = {
                $regex: missionName,
                $options: 'i'
            }
        }
        if (projectName) {
            queryConditions.projectName = {
                $regex: projectName,
                $options: 'i'
            }
        }
        
        if (Object.keys(queryConditions).length > 0) {
            pipeline.push({ $match: queryConditions })
        }
        
        pipeline.push({
            $sort: {
                projectNamePinyin: 1,
                endTime: -1
            }
        })
        
        const missions = await Mission.aggregate(pipeline)
            // .collation({
            //     locale: 'zh@collation=pinyin',
            //     strength: 1
            // })
        
        // const missions = await Mission.find(queryConditions)
        //     .sort({ endTime: 1 })
        //     .select("createdTime endTime status statusName projectName startTime missionName")
        
        res.json({
            code: 0,
            data: missions
        })
        
    } catch (err) {
        res.json({
            code: -1,
            msg: '获取任务列表失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 开始mission
exports.startMission = async (req, res) => {
    try {
        const { id } = req.query
        const mission = await Mission.findById(id)
        
        if (!mission) {
            return res.json({
                code: -1,
                msg: '任务不存在'
            })
        }
        
        if (mission.status === 1 || mission.status == 2 || (mission.status === 3 && mission.startTime)) {
            return res.json({
                code: -1,
                msg: '只能开始<未开始>,<未开始且已超时>的任务'
            })
        }
        if (mission.status === 0) {
            
            mission.status = 1
            mission.statusName = '进行中'
        } else if (mission.status === 3) {
            
            mission.status = 3
            mission.statusName = '已超时'
        }
        
        const todayStart = new Date()
        todayStart.setHours(0, 0, 0, 0)
        mission.startTime = todayStart
        await mission.save()
        
        res.json({
            code: 0,
            data: mission
        })
        
    } catch (err) {
        res.json({
            code: -1,
            msg: '开始任务失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 检查任务是否已超时,并将已超时任务的状态置为超时3
exports.checkMissionOvertime = async (req, res) => {
    try {
        const todayStart = new Date()
        todayStart.setHours(0, 0, 0, 0)
        
        const result = await Mission.updateMany(
            {
                endTime: { $lt: todayStart },
                status: { $ne: 2 }
            },
            {
                $set: {
                    status: 3,
                    statusName: '已超时'
                }
            }
        )
        
        res.json({
            code: 0,
            msg: '检查任务状态完成'
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '检查任务状态失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 完成mission
exports.completeMission = async (req, res) => {
    try {
        const { id } = req.query
        const mission = await Mission.findById(id)
        
        if (!mission) {
            return res.json({
                code: -1,
                msg: '任务不存在'
            })
        }
        
        if (mission.status === 2) {
            return res.json({
                code: -1,
                msg: '只能完成<未开始>,<进行中>和<已超时>的任务'
            })
        }
        
        mission.status = 2
        mission.statusName = '已完成'
        await mission.save()
        
        res.json({
            code: 0,
            data: mission
        })
        
    } catch (err) {
        res.json({
            code: -1,
            msg: '完成任务失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 获取任务详情
exports.getMissionDetail = async (req, res) => {
    try {
        const { id } = req.query
        const mission = await Mission.findById(id)
        if (!mission) {
            return res.json({
                code: -1,
                msg: '任务不存在'
            })
        }
        res.json({
            code: 0,
            data: mission
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '获取任务详情失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 编辑任务
exports.updateMission = async (req, res) => {
    try {
        const { id, missionName, endTime, projectName, startTime } = req.body
        
        const mission = await Mission.findById(id)
        
        const updateMissionObj = {
            missionName,
            endTime,
            projectName,
            startTime
        }
        
        const inputTime = new Date(endTime)
        
        const today = new Date()
        
        today.setHours(0, 0, 0, 0)
        
        if (inputTime > today && mission.status === 3) {
            updateMissionObj.status = 1
            updateMissionObj.statusName = '进行中'
        }
        
        if (inputTime < today && mission.status < 2) {
            updateMissionObj.status = 3
            updateMissionObj.statusName = '已超时'
        }
        
        
        const updateMission = await Mission.findByIdAndUpdate(id, 
        {
            $set: updateMissionObj
        },
        { new: true }
        )
        res.json({
            code: 0,
            data: updateMission
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '编辑任务失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}


// 给任务添加备注或修改备注
exports.updateMissionRemark = async (req, res) => {
    try {
        const { id, remark } = req.body
        const mission = await Mission.findByIdAndUpdate(id,
        {
            $set: {
                remark
            }
        },
        { new: true })
        res.json({
            code: 0,
            data: mission
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '编辑任务备注失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}











