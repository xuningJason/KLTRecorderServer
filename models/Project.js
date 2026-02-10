const mongoose = require('mongoose')

const ProjectSchema = new mongoose.Schema({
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
    }
})

module.exports = mongoose.model('Project', ProjectSchema)