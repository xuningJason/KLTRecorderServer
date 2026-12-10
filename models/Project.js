const mongoose = require('mongoose')

const ProjectSchema = new mongoose.Schema({
    appliedPaymentIds: [{ type: mongoose.Schema.Types.ObjectId }],
    createTime: {
        type: Date,
        default: Date.now
    },
    createUser: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true  
    },
    projectName: {
        type: String,
        required: true
    },
    departmentName: {
        type: String,
        required: true
    },
    partAHeadName: {
        type: String,
        required: true
    },
    partBHeadName: {
        type: String,
        required: true
    },
    remark: {
        type: String
    },
    amount: {
        type: Number
    },
    status: {
        type: Number,
        default: 0
    },
    fileKey: {
        type: String
    },
    fileName: {
        type: String
    },
    incomeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Income'
    },
    balance: {
        type: Number,
        default: 0
    },
    backMoney: {
        type: Number,
        default: 0
    },
    // 每笔回款记录
    backMoneyRecords: [{
        amount: {
            type: Number,
            required: true
        },
        // 只需要日期，使用 YYYY-MM-DD，避免时区换算导致跨日
        backDate: {
            type: String,
            required: true
        },
        createUser: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        createTime: {
            type: Date,
            default: Date.now
        }
    }],
    auditUserName: {
        type: String
    },
    auditTime: {
        type: Date
    },
    finishUserName: {
        type: String
    },
    finishTime: {
        type: Date
    }
})

module.exports = mongoose.model('Project', ProjectSchema)
