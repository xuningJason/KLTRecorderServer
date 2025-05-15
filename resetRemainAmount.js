const mongoose = require('mongoose')
const User = require('./models/User')

async function run() {
    try {
        console.log('正在连接数据库...')
        
        await mongoose.connect('mongodb://root:XVsymQ8adVg6210B@127.0.0.1:27017/weapp', {
            useNewUrlParser: true,
            useUnifiedTopology: true,
            authSource: 'admin'
        })
        
        console.log('开始重置用户额度...')
        const result = await User.updateMany(
            {},
            { $set: { remainAmount: 1000 } }
        )
        
        console.log(`成功重置 ${result.nModified} 个用户的额度`)
    } catch (error) {
        console.error('重置失败：', error.message)
        process.exitCode = 1
    } finally {
        // 确保连接关闭
        await mongoose.disconnect()
        console.log('数据库连接已关闭')
    }
}

// 添加超时处理
const timeout = setTimeout(() => {
    console.error('操作超时，强制退出')
    process.exit(1)
}, 60000)

run()
    .then(() => clearTimeout(timeout))
    .catch(() => process.exit(1))