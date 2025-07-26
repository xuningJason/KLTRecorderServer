const mongoose = require('mongoose')

const RoleSchema = new mongoose.Schema({
    name: {
        required: true,
        type: String,
        unique: true
    },
    type: {
        required: true,
        type: String,
        unique: true
    },
    menus: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Routes',
        required: true
    }],
    createdTime: { type: Date, default: Date.now }
})

module.exports = mongoose.model('Role', RoleSchema)