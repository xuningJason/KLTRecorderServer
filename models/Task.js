const mongoose = require('mongoose')

const TaskSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    createUser: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    createdTime: {
        type: Date,
        default: Date.now
    },
    doneTime: {
        type: Date
    },
    type: {
        type: Number
    },
    typeName: {
        type: String
    },
    taskName: {
        type: String,
        maxlength: 50,
        required: true
    },
    projectName: {
        type: String,
        required: true,
        maxlength: 50
    },
    status: {
        type: Number,
        required: true,
        default: 0
    },
    star: {
        type: Number,
        required: true
    }
})

module.exports = mongoose.model('Task', TaskSchema)