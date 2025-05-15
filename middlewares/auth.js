const jwt = require('jsonwebtoken')

module.exports = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1]
    if (!token) {
        return res.status(401).json({ code: -1, msg: '未授权' })
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        req.auth = { userId: decoded.userId }
        next()
    } catch (err) {
        res.status(401).json({ code: -1, msg: 'Token无效' })
    }
}