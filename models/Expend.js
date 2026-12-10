const mongoose = require('mongoose')

const ExpendSchema = new mongoose.Schema({
    paymentProcessing: { type: Boolean, default: false },
    createTime: {
        type: Date,
        default: Date.now
    },
    createUser: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true  
    },
    project: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Project'
    },
    projectName: {
        type: String
    },
    projectId: {
        type: String,
        required: true
    },
    amount: {
        type: Number
    },
    fileKey: {
        type: String  
    },
    taxFileKey: {
        type: String  
    },
    taxFileKeys: [{
        type: String
    }],
    backFileKey: {
        type: String  
    },
    expendDate: {
        type: Date
    },
    remark: {
        type: String
    },
    expendTypeName: {
        type: String
    },
    expendType: {
        type: Number,
        required: true
    },
    sourceId: {
        type: Number,
        required: true
    },
    sourceName: {
        type: String
    },
    settlementType: {
        type: Number,
        required: true
    },
    settlementTypeName: {
        type: String
    },
    wishAuditUser: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true  
    },
    auditUserName: {
        type: String
    },
    paymentUserName: {
        type: String  
    },
    paymentTime: {
        type: Date  
    },
    auditTime: {
        type: Date  
    },
    auditStatus: {
        type: Number,
        default: 0
    },
    auditStatusName: {
        type: String,
        default: '待审批'
    },
    invoiceDate: {
        type: Date
    }
})

ExpendSchema.index({ sourceId: 1, invoiceDate: -1, createTime: -1 })
ExpendSchema.index({ sourceId: 1, createTime: -1 })

module.exports = mongoose.model('Expend', ExpendSchema)
