const mongoose = require('mongoose')

const TestdataSchema = new mongoose.Schema({
    createTime: {
        type: Date,
        default: Date.now
    },
    value: {
        type: Number
    },
    deviceId: {
        type: String
    }
})

module.exports = mongoose.model('Testdata', TestdataSchema)