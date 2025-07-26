const mongoose = require('mongoose')

const RoutesSchema = new mongoose.Schema({
    name: {
        required: true,
        type: String,
        unique: true
    },
    title: {
        required: true,
        type: String
    },
    parentPath: {
        required: false,
        type: String
    },
    path: {
        required: true,
        type: String
    },
    component: {
        required: true,
        type: String
    },
    icon: {
        required: true,
        type: String
    },
    createdTime: {
        type: Date,
        default: Date.now
    }
})

module.exports = mongoose.model('Routes', RoutesSchema)