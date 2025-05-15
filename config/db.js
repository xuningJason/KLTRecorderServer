const mongoose = require('mongoose')

const connectDB = async () => {
    try {
        await mongoose.connect('mongodb://root:XVsymQ8adVg6210B@127.0.0.1:27017/weapp', {
            useNewUrlParser: true,
            useUnifiedTopology: true,
            authSource: 'admin'
        })
        console.log('MongoDB Connected')
    } catch (err) {
        console.error(err.message)
        process.exit(1)
    }
}

module.exports = connectDB