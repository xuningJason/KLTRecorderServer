const router = require('express').Router()
const User = require('../models/User')
const Expense = require('../models/OperatingExpense')
const File = require('../models/File')
const validAmount = require('../utils/amount')
const categories = ['房租', '水电', '物业', '采购', '其他']
const validDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v
const fail = (res, msg, status = 400) => res.status(status).json({ code: -1, msg })
const wrap = fn => async (req, res) => { try { await fn(req, res) } catch (e) { res.status(500).json({ code: -1, msg: '运营费用操作失败，请稍后重试' }) } }
router.use(async (req, res, next) => {
    try {
        const u = await User.findById(req.auth.userId).populate('role')
        if (!u || (!u.editAble && !u.role.some(r => r && r.type === 'DEFAULT_AUDIT'))) return fail(res, '无运营管理权限', 403)
        next()
    } catch (e) { fail(res, '权限检查失败', 500) }
})
async function filesExist(keys) {
    return keys.every(k => typeof k === 'string' && k.length > 0 && k.length <= 1024) && await File.countDocuments({ objectKey: { $in: [...new Set(keys)] } }) === new Set(keys).size
}
router.get('/', wrap(async (req, res) => {
    const { category, status, startDate, endDate } = req.query
    const pageNum = Number(req.query.pageNum || 1), pageSize = Number(req.query.pageSize || 10)
    if (!Number.isInteger(pageNum) || pageNum < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) return fail(res, '分页参数错误')
    const q = {}
    if (category) { if (!categories.includes(category)) return fail(res, '类别无效'); q.category = category }
    if (status) { if (!['pending','approved','paid'].includes(status)) return fail(res, '状态无效'); q.status = status }
    if (startDate || endDate) {
        if (!validDate(startDate) || !validDate(endDate) || startDate > endDate) return fail(res, '日期范围无效')
        q.expenseDate = { $gte: startDate, $lte: endDate }
    }
    const [rows, total, sums] = await Promise.all([
        Expense.find(q).sort({ expenseDate: -1, _id: -1 }).skip((pageNum-1)*pageSize).limit(pageSize).populate('createUser auditUser paymentUser', 'userName').lean(),
        Expense.countDocuments(q), Expense.aggregate([{ $match: q }, { $group: { _id: null, totalCents: { $sum: '$amountCents' }, paidCents: { $sum: { $cond: [{ $eq: ['$status','paid'] }, '$amountCents', 0] } } } }])
    ])
    res.json({ code: 0, data: { rows, total, totalAmount: (sums[0]?.totalCents || 0)/100, paidAmount: (sums[0]?.paidCents || 0)/100 } })
}))
const saveExpense = wrap(async (req, res) => {
    const { title, category, amount, expenseDate, remark = '', voucherKey } = req.body || {}
    if (typeof title !== 'string' || !title.trim() || title.length > 120 || !categories.includes(category) || !validAmount(amount, { zero: false }) || !validDate(expenseDate) || typeof remark !== 'string' || remark.length > 2000) return fail(res, '请填写有效的名称、类别、金额和日期')
    if (!await filesExist([voucherKey])) return fail(res, '请先上传有效凭证')
    const values = { title: title.trim(), category, amountCents: Math.round(Number(amount)*100), expenseDate, remark, voucherKey }
    let row
    if (req.params && req.params.id) {
        if (!/^[a-f\d]{24}$/i.test(req.params.id)) return fail(res, '记录 ID 无效')
        row = await Expense.findOneAndUpdate({ _id: req.params.id, status: 'pending' }, { $set: values }, { new: true, runValidators: true })
        if (!row) return fail(res, '仅可编辑待审批费用，请刷新', 409)
    } else row = await Expense.create({ ...values, createUser: req.auth.userId })
    res.json({ code: 0, data: row })
})
router.post('/', saveExpense)
router.post('/:id/edit', saveExpense)
router.post('/:id/:action', wrap(async (req, res) => {
    const { id, action } = req.params
    if (!/^[a-f\d]{24}$/i.test(id)) return fail(res, '记录 ID 无效')
    const q = { _id: id }, set = {}
    if (action === 'approve') { q.status = 'pending'; Object.assign(set, { status: 'approved', auditUser: req.auth.userId, auditTime: new Date() }) }
    else if (action === 'pay') {
        if (!await filesExist([req.body.receiptKey])) return fail(res, '请上传有效回单')
        q.status = 'approved'; Object.assign(set, { status: 'paid', receiptKey: req.body.receiptKey, paymentUser: req.auth.userId, paymentTime: new Date() })
    } else if (action === 'invoices') {
        const keys = req.body.invoiceKeys
        if (!Array.isArray(keys) || !keys.length || keys.length > 20 || !await filesExist(keys)) return fail(res, '请上传有效发票，单次最多20个')
        const row = await Expense.findOneAndUpdate(q, { $addToSet: { invoiceKeys: { $each: keys } } }, { new: true })
        if (!row) return fail(res, '记录不存在', 404)
        return res.json({ code: 0, data: row })
    } else if (action === 'delete') {
        const row = await Expense.findOneAndDelete({ _id: id, status: 'pending' })
        if (!row) return fail(res, '仅可删除待审批记录，请刷新', 409)
        return res.json({ code: 0 })
    } else return fail(res, '操作不存在', 404)
    const row = await Expense.findOneAndUpdate(q, { $set: set }, { new: true, runValidators: true })
    if (!row) return fail(res, '记录状态已变化，请刷新，勿重复操作', 409)
    res.json({ code: 0, data: row })
}))
module.exports = router
