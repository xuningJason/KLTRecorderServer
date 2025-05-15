const mongoose = require('mongoose')

const RecordSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    recordTime: {
        type: Date,
        default: Date.now
    },
    remark: {
        type: String,
        maxlength: 100
    },
    amount: {
        type: Number,
        required: true,
        min: 0.01
    },
    type: {
        type: Number,
        required: true
    }
})

module.exports = mongoose.model('Record', RecordSchema)