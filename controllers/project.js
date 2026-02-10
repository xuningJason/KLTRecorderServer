const Project = require('../models/Project')
const User = require('../models/User')

// 创建项目
exports.createProject = async (req, res) => {
    try {
        const { projectName, departmentName, partAHeadName, partBHeadName, remark } = req.body
        const { userId } = req.auth
        
        if (!projectName || !departmentName || !partAHeadName || !partBHeadName) {
            return res.json({
                code: -1,
                msg: '请补全参数'
            })
        }
        
        const project = new Project({
            createUser: userId,
            projectName,
            departmentName,
            partAHeadName,
            partBHeadName,
            remark: remark || ''
        })
        
        await project.save()
        
        res.json({
            code: 0,
            data: {
                projectId: project._id,
                createTime: project.createTime
            }
        })
        
    } catch (err) {
        res.json({
            code: -1,
            msg: '项目创建失败:' + Object.values(err.errors).map(e => e.message).join('，')
        })
    }
}

// 删除项目
exports.deleteProject = async (req, res) => {
    try {
        const { id } = req.query
        const deletedProject = await Project.findByIdAndDelete({
            _id: id
        })
        if (!deletedProject) {
            return res.json({
                code: -1,
                msg: '项目不存在，删除失败'
            })
        }
        res.json({
            code: 0,
            msg: '删除成功'
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '项目删除失败:' + Object.values(err.errors).map(e => e.message).join('，')
        })
    }
}

// 获取项目列表
exports.getProjectList = async (req, res) => {
    try {
        const { projectName, startTime, endTime } = req.query
        const start = new Date(startTime)
        const end = new Date(endTime)
        const queryConditions = {
            createTime: { $gte: start, $lte: end }
        }
        if (projectName) {
            queryConditions.projectName = {
                $regex: projectName,
                $options: 'i'
            }
        }
        
        const projects = await Project.find(queryConditions)
            .sort({ createTime: -1 })
        
        res.json({
            code: 0,
            data: projects
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '获取项目列表失败:' + Object.values(err.errors).map(e => e.message).join('，')
        })
    }
}

// 获取项目详情
exports.getProjectDetail = async (req, res) => {
    try {
        const { id } = req.query
        const project = await Project.findById(id)
        if (!project) {
            return res.json({
                code: -1,
                msg: '项目不存在'
            })
        }
        res.json({
            code: 0,
            data: project
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '获取项目详情失败:' + Object.values(err.errors).map(e => e.message).join('，')
        })
    }
}

// 编辑项目
exports.updateProject = async (req, res) => {
    try {
        const { id, projectName, departmentName, partAHeadName, partBHeadName, remark } = req.body
        const updateProject = await Project.findByIdAndUpdate(id,
            {
                $set: {
                    projectName,
                    departmentName,
                    partAHeadName,
                    partBHeadName,
                    remark
                }
            },
            { new: true }
        )
        res.json({
            code: 0,
            data: updateProject
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '编辑项目失败:' + Object.values(err.errors).map(e => e.message).join('，')
        })
    }
}














