const validAmount = require('../utils/amount')
const mongoose = require('mongoose')
const Project = require('../models/Project')
const Income = require('../models/Income')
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
            msg: '项目创建失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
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
            msg: '项目删除失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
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
            .populate({
                path: "incomeId",
                select: "amount voucherNo remark incomeDate"
            })
        
        res.json({
            code: 0,
            data: projects
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '获取项目列表失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 获取项目详情
exports.getProjectDetail = async (req, res) => {
    try {
        const { id } = req.query
        const project = await Project.findById(id).populate({
            path: 'incomeId',
            select: 'amount voucherNo remark incomeDate'
        })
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
            msg: '获取项目详情失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 编辑项目
exports.updateProject = async (req, res) => {
    try {
        const { id, projectName, departmentName, partAHeadName, partBHeadName, remark, amount, fileKey, fileName } = req.body
        // if (!fileKey) {
        //     return res.json({
        //         code: -1,
        //         msg: '请上传项目文件！'
        //     })
        // }
        const updateProject = await Project.findByIdAndUpdate(id,
            {
                $set: {
                    projectName,
                    departmentName,
                    partAHeadName,
                    partBHeadName,
                    remark,
                    fileKey,
                    fileName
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
            msg: '编辑项目失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 编辑项目及合同信息
exports.updateProjectWithContract = async (req, res) => {
    try {
        const {
            id,
            projectName,
            departmentName,
            partAHeadName,
            partBHeadName,
            remark,
            fileKey,
            fileName,
            contract
        } = req.body || {}

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.json({
                code: -1,
                msg: '项目 ID 无效'
            })
        }

        if (!projectName || !departmentName || !partAHeadName || !partBHeadName) {
            return res.json({
                code: -1,
                msg: '请补全项目基本信息'
            })
        }

        const project = await Project.findById(id)

        if (!project) {
            return res.json({
                code: -1,
                msg: '项目不存在'
            })
        }

        let income = null
        let contractAmount = null
        let oldAmount = 0

        // contract 为 null：只更新项目基本信息，不修改合同金额。
        if (contract !== null) {
            if (!contract || typeof contract !== 'object') {
                return res.json({
                    code: -1,
                    msg: '合同信息格式错误'
                })
            }

            contractAmount = Number(contract.amount)
            const amountInCents = contractAmount * 100

            // 金额允许为 0，不允许负数，最多两位小数。
            if (
                contract.amount === null ||
                contract.amount === '' ||
                !Number.isFinite(contractAmount) ||
                contractAmount < 0 ||
                !Number.isSafeInteger(Math.round(amountInCents)) ||
                Math.abs(amountInCents - Math.round(amountInCents)) > 0.000001
            ) {
                return res.json({
                    code: -1,
                    msg: '合同金额无效'
                })
            }

            if (
                typeof contract.voucherNo !== 'string' ||
                !contract.voucherNo.trim()
            ) {
                return res.json({
                    code: -1,
                    msg: '请填写合同凭证号'
                })
            }

            if (!/^\d{4}-\d{2}-\d{2}$/.test(contract.incomeDate || '')) {
                return res.json({
                    code: -1,
                    msg: '合同日期格式应为 YYYY-MM-DD'
                })
            }

            const incomeDate = new Date(
                `${contract.incomeDate}T00:00:00.000Z`
            )

            if (
                Number.isNaN(incomeDate.getTime()) ||
                incomeDate.toISOString().slice(0, 10) !== contract.incomeDate
            ) {
                return res.json({
                    code: -1,
                    msg: '合同日期无效'
                })
            }

            if (project.incomeId) {
                // 已有合同：修改原记录，不再新建。
                income = await Income.findById(project.incomeId)

                if (!income) {
                    return res.json({
                        code: -1,
                        msg: '原合同记录不存在，请先核对历史数据'
                    })
                }

                oldAmount = Number(income.amount)

                if (!Number.isFinite(oldAmount)) {
                    return res.json({
                        code: -1,
                        msg: '原合同金额无效，请先核对历史数据'
                    })
                }
            } else {
                // 首次录入合同信息。
                income = new Income({
                    projectId: project._id,
                    createUser: req.auth.userId
                })
            }

            const currentBalance = Number(project.balance)

            if (!Number.isFinite(currentBalance)) {
                return res.json({
                    code: -1,
                    msg: '项目余额无效，请先核对历史数据'
                })
            }

            income.projectName = projectName
            income.amount = contractAmount
            income.voucherNo = contract.voucherNo.trim()
            income.incomeDate = incomeDate
            income.remark = contract.remark || ''

            // 余额仅按合同金额差额调整，避免重复增加整笔金额。
            const difference =
                (
                    Math.round(contractAmount * 100) -
                    Math.round(oldAmount * 100)
                ) / 100

            project.amount = contractAmount
            project.balance =
                Math.round((currentBalance + difference) * 100) / 100

            // status 继续用于项目原有流程，不根据文件上传情况覆盖。
            // 0：原未审核状态；首次保存合同信息后推进为 1。
            // 2：已结题，保持不变。
            if (Number(project.status) === 0) {
                project.status = 1
            }
        }

        project.projectName = projectName
        project.departmentName = departmentName
        project.partAHeadName = partAHeadName
        project.partBHeadName = partBHeadName
        project.remark = remark || ''
        project.fileKey = fileKey || ''
        project.fileName = fileName || ''

        if (income) {
            await income.save()
            project.incomeId = income._id
        }

        await project.save()

        return res.json({
            code: 0,
            msg: '项目保存成功',
            data: {
                // 前端用此字段确认服务端支持合同信息安全保存。
                contractUpdateVersion: 1
            }
        })
    } catch (err) {
        return res.json({
            code: -1,
            msg: '项目保存失败：' + (err.message || '未知错误')
        })
    }
}

// 编辑项目状态
exports.updateProjectStatus = async (req, res) => {
    try {
        const { id, status } = req.query
        const project = await Project.findById(id)
        if (!project) {
            return res.json({
                code: -1,
                msg: '项目不存在'
            })
        }
        project.status = status
        await project.save()
        res.json({
            code: 0,
            data: project
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '编辑项目失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 审核
exports.incomeAmount = async (req, res) => {
    try {
        const { projectId, incomeDate, amount, voucherNo, remark } = req.body
        if (!validAmount(amount, { zero: false })) return res.status(400).json({ code: -1, msg: '收入金额须大于零且最多两位小数' })
        const userId = req.auth.userId
        const currentUser = await User.findById(userId)
        if (!amount || !voucherNo || !incomeDate) {
            return res.json({
                code: -1,
                msg: '请将参数补齐！'
            })
        }
        const project = await Project.findById(projectId)
        if (!project) {
            return res.json({
                code: -1,
                msg: '项目不存在！'
            })
        }
        const projectName = project.projectName
        const income = new Income({
            projectId,
            projectName,
            incomeDate,
            voucherNo,
            amount,
            remark,
            createUser: userId
        })
        await income.save()
        project.incomeId = income._id
        project.amount = income.amount
        project.balance = income.amount + project.balance
        project.auditUserName = currentUser.userName
        project.auditTime = new Date()
        project.status = 1
        await project.save()
        res.json({
            code: 0,
            data: {
                incomeId: income._id,
                createTime: income.createTime
            }
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '审核失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 回款
// exports.backMoney = async (req, res) => {
//     try {
//         const { id, backMoney } = req.query
//         const back = Number(backMoney)
//         if (!back && back !== 0) {
//             return res.json({
//                 code: -1,
//                 msg: '请将参数补齐'
//             })
//         }
//         const project = await Project.findById(id)
//         if (!project) {
//             return res.json({
//                 code: -1,
//                 msg: '项目不存在！'
//             })
//         }
//         project.backMoney = project.backMoney + back
//         await project.save()
//         res.json({
//             code: 0,
//             msg: '回款成功'
//         })
//     } catch (err) {
//         res.json({
//             code: -1,
//             msg: '回款失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
//         })
//     }
// }

// 回款
exports.backMoney = async (req, res) => {
    try {
        const { id, backMoney, backDate } = req.query
        const { userId } = req.auth

        if (!id || backMoney === undefined || backMoney === '' || !backDate) {
            return res.json({
                code: -1,
                msg: '请填写项目、回款金额和回款日期'
            })
        }

        const amount = Number(backMoney)

        // 当前保留原接口允许 0 和负数的行为。
        // 如果业务规定回款必须大于 0，可改为 amount <= 0。
        if (!validAmount(backMoney, { signed: true })) {
            return res.json({
                code: -1,
                msg: '回款金额无效'
            })
        }

        // 验证日期格式和实际日期，例如排除 2026-02-30
        if (!/^\d{4}-\d{2}-\d{2}$/.test(backDate)) {
            return res.json({
                code: -1,
                msg: '回款日期格式应为 YYYY-MM-DD'
            })
        }

        const date = new Date(`${backDate}T00:00:00.000Z`)
        if (Number.isNaN(date.getTime()) ||
            date.toISOString().slice(0, 10) !== backDate) {
            return res.json({
                code: -1,
                msg: '回款日期无效'
            })
        }

        // 同一次原子更新中增加累计金额并保存明细，
        // 避免并发回款时覆盖彼此的累计值。
        const project = await Project.findByIdAndUpdate(
            id,
            {
                $inc: { backMoney: amount },
                $push: {
                    backMoneyRecords: {
                        amount,
                        backDate,
                        createUser: userId,
                        createTime: new Date()
                    }
                }
            },
            { new: true, runValidators: true }
        )

        if (!project) {
            return res.json({
                code: -1,
                msg: '项目不存在'
            })
        }

        return res.json({
            code: 0,
            msg: '回款成功'
        })
    } catch (err) {
        return res.json({
            code: -1,
            msg: '回款失败：' + err.message
        })
    }
}

// 查询指定年份的回款总额
exports.getAnnualBackMoney = async (req, res) => {
    try {
        const { year } = req.query

        if (!/^\d{4}$/.test(String(year || ''))) {
            return res.json({
                code: -1,
                msg: '年份格式应为四位数字'
            })
        }

        const yearNumber = Number(year)
        if (yearNumber < 1 || yearNumber > 9998) {
            return res.json({
                code: -1,
                msg: '年份超出范围'
            })
        }

        const start = `${year}-01-01`
        const end = `${yearNumber + 1}-01-01`

        const result = await Project.aggregate([
            { $unwind: '$backMoneyRecords' },
            {
                $match: {
                    'backMoneyRecords.backDate': {
                        $gte: start,
                        $lt: end
                    }
                }
            },
            {
                $group: {
                    _id: null,
                    total: { $sum: '$backMoneyRecords.amount' }
                }
            }
        ])

        return res.json({
            code: 0,
            data: {
                year: yearNumber,
                total: result.length ? result[0].total : 0
            }
        })
    } catch (err) {
        return res.json({
            code: -1,
            msg: '查询年度回款失败：' + err.message
        })
    }
}

exports.finishProject = async (req, res) => {
    try {
        const { id } = req.query
        const { userId } = req.auth
        const currentUser = await User.findById(userId)
        const project = await Project.findById(id)
        if (!project) {
            return res.json({
                code: -1,
                msg: '项目不存在！'
            })
        }
        project.status = 2
        project.finishUserName = currentUser.userName
        project.finishTime = new Date()
        await project.save()
        res.json({
            code: 0,
            msg: '结题成功'
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '结题失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}














