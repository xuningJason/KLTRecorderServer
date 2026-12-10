const User = require('../models/User')
const Record = require('../models/Record')
const Expend = require('../models/Expend')
const Project = require('../models/Project')
const Task = require('../models/Task')
const Mission = require('../models/Mission')
const adminOnly = new Set(['/createRole', '/updateRole', '/bindRole2User', '/createRoute', '/updateRoute', '/deleteRoute', '/resetAllRecordsType', '/resetAllUserEmployee'])
const owned = {
    '/deleteTask': [Task, 'createUser'], '/updateTask': [Task, 'createUser'],
    '/deleteMission': [Mission, 'createUser'], '/updateMission': [Mission, 'createUser'],
    '/startMission': [Mission, 'createUser'], '/completeMission': [Mission, 'createUser'],
    '/updateMissionRemark': [Mission, 'createUser'],
    '/deleteRecord': [Record, 'userId'],
    '/deleteExpend': [Expend, 'createUser'], '/editRemark': [Expend, 'createUser'],
    '/addTaxFile': [Expend, 'createUser'], '/replaceExpendAttachment': [Expend, 'createUser'],
    '/deleteProject': [Project, 'createUser'], '/updateProject': [Project, 'createUser'],
    '/updateProjectWithContract': [Project, 'createUser'], '/updateProjectStatus': [Project, 'createUser'],
    '/incomeAmount': [Project, 'createUser', 'projectId'], '/backMoney': [Project, 'createUser'],
    '/finishProject': [Project, 'createUser']
}
module.exports = async (req, res, next) => {
    try {
        const user = await User.findById(req.auth.userId).populate('role')
        if (!user) return res.status(401).json({ code: -1, msg: '用户不存在，请重新登录' })
        const path = req.path.replace(/\/+$/, '').toLowerCase()
        // Match the frontend: audit role is required even for editAble administrators.
        if (path === '/auditexpend' || path === '/makepayment') {
            if (!user.role?.some(role => role && role.type === 'DEFAULT_AUDIT')) {
                return res.status(403).json({ code: -1, msg: '需要审批角色权限' })
            }
            if (path === '/auditexpend') {
                const id = req.query.id
                if (typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id)) return res.status(400).json({ code: -1, msg: '记录 ID 格式错误' })
                const expend = await Expend.findById(id)
                if (!expend) return res.status(404).json({ code: -1, msg: '支出不存在' })
                if (String(expend.wishAuditUser) !== String(user._id)) return res.status(403).json({ code: -1, msg: '仅指定审批人可审批' })
            }
            return next()
        }
        if (user.editAble) return next()
        if ([...adminOnly].some(p => p.toLowerCase() === path)) return res.status(403).json({ code: -1, msg: '仅管理员可执行此操作' })
        const rule = Object.entries(owned).find(([p]) => p.toLowerCase() === path)?.[1]
        if (rule) {
            const [model, owner, field = 'id'] = rule
            const id = req.method === 'GET' ? req.query[field] : (req.body || {})[field]
            if (typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id)) return res.status(400).json({ code: -1, msg: '记录 ID 格式错误' })
            const record = await model.findById(id)
            if (!record) return res.status(404).json({ code: -1, msg: '记录不存在' })
            if (String(record[owner]) !== String(user._id)) return res.status(403).json({ code: -1, msg: '只能修改或删除本人记录' })
        }
        next()
    } catch (err) { res.status(500).json({ code: -1, msg: '权限检查失败' }) }
}
