const validAmount = require('../utils/amount')
const Record = require('../models/Record')
const User = require('../models/User')

// 创建数据记录
exports.createRecord = async (req, res) => {
    try {
        const { amount, remark, type } = req.body
        if (!validAmount(amount, { signed: true })) return res.status(400).json({ code: -1, msg: '金额格式错误，最多两位小数' })
        const userId = req.auth.userId

        // 创建新纪录
        const record = new Record({
            userId,
            amount,
            type,
            remark: remark || ''
        })

        await record.save()

        res.status(200).json({
            code: 0,
            data: {
                recordId: record._id,
                recordTime: record.recordTime
            }
        })
    } catch (err) {
        if (err.name === 'ValidationError') {
            return res.status(400).json({
                code: -1,
                msg: '数据校验失败：' + Object.values(err.errors || {}).map(e => e.message).join('，')
            })
        }
        res.status(500).json({
            code: -1,
            msg: '创建失败'
        })
    }
}

// 删除单条记录
exports.deleteRecord = async (req, res) => {
    try {
        const { id } = req.query

        const { userId } = req.auth

        const deleteRecord = await Record.findByIdAndDelete({
            _id: id
        })

        if (!deleteRecord) {
            return res.json({
                code: -1,
                msg: '记录不存在，删除失败'
            })
        }

        res.json({
            code: 0,
            msg: '删除成功'
        })

    } catch (err) {
        res.status(500).json({
            code: -1,
            msg: '删除失败，请联系管理员'
        })
    }
}

// 获取用户的所有记录
exports.getRecords = async (req, res) => {
    try {
        const records = await Record.find({
            userId: req.auth.userId
        })
            .sort({ recordTime: -1 })
            .select('recordTime remark amount type')
        res.json({
            code: 0,
            data: records
        })
    } catch (err) {
        res.status(500).json({
            code: -1,
            msg: '获取数据失败'
        })
    }
}

exports.getAllRecordsByParams = async (req, res) => {
    try {
        const { phone, startTime, endTime, type } = req.query
        const { userId } = req.auth
        const currentUser = await User.findById(userId)
        
        // 参数校验
        // 时间参数必须成对出现或不出现
        if ((startTime && !endTime) || (!startTime && endTime)) {
            return res.status(400).json({
                code: -1,
                msg: '起始时间必须同时传'
            })
        }

        // 手机号格式校验
        if (phone && !/^1[3-9]\d{9}$/.test(phone)) {
            return res.status(400).json({
                code: -1,
                msg: '手机号格式错误'
            })
        }

        // 时间格式校验
        let start, end
        if (startTime && endTime) {
            start = new Date(startTime)
            end = new Date(endTime)
            if (isNaN(start.getTime()) || isNaN(end.getTime())) {
                return res.status(400).json({
                    code: -1,
                    msg: '时间格式错误'
                })
            }
            if (start > end) {
                return res.status(400).json({
                    code: -1,
                    msg: '时间范围无效'
                })
            }
        }

        let queryConditions = {}
        
        if (['0', '1', '2', '3', '4'].includes(type)) {
            queryConditions.type = Number(type)
        }
        // 处理权限
        if (phone) {
            // 非管理员且非本人 -> 拒绝
            if (!currentUser.editAble && currentUser.phoneNumber !== phone) {
                return res.json({
                    code: -1,
                    msg: '无权访问该用户的数据'
                })
            }
            const user = await User.findOne({ phoneNumber: phone })
            if (!user) {
                return res.status(404).json({
                    code: -1,
                    msg: '查询的用户不存在'
                })
            }
            queryConditions.userId = user._id
        } else {
            // 未传手机号时 普通用户只能查询自己
            if (!currentUser.editAble) {
                queryConditions.userId = userId
            }
        }
        
        if (startTime && endTime) {
            queryConditions.recordTime = { $gte: start, $lte: end }
        }
        
        // 查询数据
        const records = await Record.find(queryConditions)
            .sort({ recordTime: -1 })
            .select("recordTime remark amount type")
            .populate({
                path: 'userId',
                select: 'phoneNumber userName'
            })// 关联手机号
        
        res.json({
            code: 0,
            data: {
                data: records
            }
        })
    } catch (err) {
        res.status(500).json({
            code: -1,
            msg: '查询失败' + err.message
        })
    }
}

exports.getRecordsByParams = async (req, res) => {
    try {
        const { phone, startTime, endTime, pageNum, pageSize, type } = req.query
        const { userId } = req.auth
        const currentUser = await User.findById(userId)

        // 参数校验
        // 时间参数必须成对出现或不出现
        if ((startTime && !endTime) || (!startTime && endTime)) {
            return res.status(400).json({
                code: -1,
                msg: '起始时间必须同时传'
            })
        }

        // 手机号格式校验
        if (phone && !/^1[3-9]\d{9}$/.test(phone)) {
            return res.status(400).json({
                code: -1,
                msg: '手机号格式错误'
            })
        }

        // 时间格式校验
        let start, end
        if (startTime && endTime) {
            start = new Date(startTime)
            end = new Date(endTime)
            if (isNaN(start.getTime()) || isNaN(end.getTime())) {
                return res.status(400).json({
                    code: -1,
                    msg: '时间格式错误'
                })
            }
            if (start > end) {
                return res.status(400).json({
                    code: -1,
                    msg: '时间范围无效'
                })
            }
        }

        let queryConditions = {}

        if (['0', '1', '2', '3', '4'].includes(type)) {
            queryConditions.type = Number(type)
        }

        // 处理权限
        if (phone) {
            // 非管理员且非本人 -> 拒绝
            if (!currentUser.editAble && currentUser.phoneNumber !== phone) {
                return res.json({
                    code: -1,
                    msg: '无权访问该用户的数据'
                })
            }
            const user = await User.findOne({ phoneNumber: phone })
            if (!user) {
                return res.status(404).json({
                    code: -1,
                    msg: '查询的用户不存在'
                })
            }
            queryConditions.userId = user._id
        } else {
            // 未传手机号时 普通用户只能查询自己
            if (!currentUser.editAble) {
                queryConditions.userId = userId
            }
        }

        if (startTime && endTime) {
            queryConditions.recordTime = { $gte: start, $lte: end }
        }

        // 查询数据
        const records = await Record.find(queryConditions)
            .skip((pageNum - 1) * pageSize)
            .limit(pageSize)
            .sort({ recordTime: -1 })
            .select("recordTime remark amount type")
            .populate({
                path: 'userId',
                select: 'phoneNumber userName'
            })// 关联手机号

        // 获取总金额数
        const totalAmountResult = await Record.aggregate([
            { $match: queryConditions },
            {
                $group: {
                    _id: null,
                    income: { $sum: {
                            $cond: [{ $eq: ['$type', 2] }, '$amount', 0]
                        } },
                    outcome: { $sum: {
                            $cond: [{ $ne: ['$type', 2] }, '$amount', 0]
                        } }
                }
            }
        ])

        const totalAmount = totalAmountResult[0]?.income || 0 // 转入
        const totalSpend = totalAmountResult[0]?.outcome || 0 // 支出

        const total = await Record.countDocuments(queryConditions)
        res.json({
            code: 0,
            data: {
                data: records,
                pagination: {
                    pageNum,
                    pageSize,
                    totalAmount,
                    totalSpend,
                    total,
                    totalPages: Math.ceil(total / pageSize)
                }
            }
        })

    } catch (err) {
        res.status(500).json({
            code: -1,
            msg: '查询失败' + err.message
        })
    }
}

exports.resetAllRecordsType = async (req, res) => {
    try {
        const result = await Record.updateMany(
            {},
            { $set: { type: 0 } },
            { multi: true }
        )
        res.json({
            code: 0,
            msg: '重置所有记录类型成功'
        })
    } catch (error) {
        res.json({
            code: -1,
            msg: '重置所有记录类型失败'
        })
    }
}

