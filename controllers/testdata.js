const Testdata = require('../models/Testdata')

exports.createTestData = async (req, res) => {
    try {
        const { deviceId, value } = req.body 
        console.error("deviceId:", deviceId)
        const testData = new Testdata({
            deviceId,
            value
        })
        
        await testData.save()
        
        res.json({
            code: 0,
            msg: '新建成功'
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '新建失败：' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}