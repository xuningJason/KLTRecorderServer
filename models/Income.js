const mongoose = require('mongoose')

const IncomeSchema = new mongoose.Schema({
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
    projectId: {
        type: String,
        required: true
    },
    amount: {
        type: Number
    },
    voucherNo: {
        type: String
    },
    incomeDate: {
        type: Date
    },
    remark: {
        type: String
    }
})

module.exports = mongoose.model('Income', IncomeSchema)