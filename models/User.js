const mongoose = require('mongoose')
const Counter = require('./Counter')

const UserSchema = new mongoose.Schema({
    userId: { type: Number, unique: true }, // 自增ID
    amountLimit: { type: Number, default: 1000 },
    password: { type: String },
    userName: { type: String },
    editAble: { type: Boolean, default: false },
    employee: { type: Boolean, default: false },
    openid: { type: String, required: true, unique: true },
    unionid: { type: String },
    phoneNumber: { type: String },
    sessionKey: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
    role: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Role'
    }]
})

// Keep credentials available to authentication internally, but never serialize them to API responses.
UserSchema.set('toJSON', {
    transform(doc, ret) {
        delete ret.password
        delete ret.sessionKey
        delete ret.openid
        delete ret.unionid
        return ret
    }
})

// 在保存用户前自动生成userId
UserSchema.pre('save', async function (next) {
    if (this.isNew) { // 仅对新文档生效
        try {
            const counter = await Counter.findOneAndUpdate(
                { _id: 'userId' },
                { $inc: { seq: 1 } },
                { new: true, upsert: true }
            )
            this.userId = counter.seq
            next()
        } catch (err) {
            next(err)
        }
    } else {
        next()
    }
})

module.exports = mongoose.model('User', UserSchema)
