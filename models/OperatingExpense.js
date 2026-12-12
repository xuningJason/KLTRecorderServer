const mongoose = require('mongoose')
const schema = new mongoose.Schema({
    category: { type: String, enum: ['房租', '水电', '物业', '采购', '其他'], required: true },
    title: { type: String, required: true, maxlength: 120 },
    amountCents: { type: Number, required: true, min: 1 },
    expenseDate: { type: String, required: true },
    remark: { type: String, maxlength: 2000, default: '' },
    voucherKey: { type: String, required: true },
    invoiceKeys: { type: [String], default: [] },
    receiptKey: String,
    status: { type: String, enum: ['pending', 'approved', 'paid'], default: 'pending' },
    createUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    auditUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    paymentUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    auditTime: Date, paymentTime: Date
}, { timestamps: true })
schema.index({ expenseDate: -1, _id: -1 })
module.exports = mongoose.model('OperatingExpense', schema)
