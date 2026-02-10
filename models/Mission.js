const mongoose = require('mongoose')

const { pinyin } = require('pinyin')

const MissionSchema = new mongoose.Schema({
    createUser: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    createdTime: {
        type: Date,
        default: Date.now
    },
    startTime: {
        type: Date
    },
    endTime: {
        type: Date
    },
    projectName: {
        type: String,
        maxlength: 50,
        required: true
    },
    projectNamePinyin: {
        type: String
    },
    missionName: {
        type: String,
        maxlength: 500,
        required: true
    },
    status: {
        type: Number,
        required: true,
        default: 0
    },
    statusName: {
        type: String
    },
    remark: {
        type: String
    }
})

MissionSchema.pre('save', function(){
    if (!this.projectNamePinyin && this.projectName) {
        this.projectNamePinyin = convertToSafePinyin(this.projectName)
    }
})

function convertToSafePinyin(text) {
    if (!text || typeof text !== 'string') return ''
    try {
        return pinyin(text, {
            style: pinyin.STYLE_NORMAL,
            heteronym: false
        })
        .flat()
        .join('')
        .toLowerCase()
    } catch (error) {
        console.error('拼音转换失败：', error)
        return text
    }
}

module.exports = mongoose.model('Mission', MissionSchema)