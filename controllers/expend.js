const validAmount = require('../utils/amount')
const User = require('../models/User')
const Expend = require('../models/Expend')
const Project = require('../models/Project')
const File = require('../models/File')
const OSS = require('ali-oss')
const archiver = require('archiver')
const path = require('path')
const ossConfig = require('../config/oss')

const ossClient = new OSS(ossConfig)
const CRT_SOURCE_ID = 1
const MAX_INVOICE_DOWNLOAD_COUNT = 100
const MAX_INVOICE_DOWNLOAD_FILE_COUNT = 500
const MAX_INVOICE_FILES_PER_RECORD = 100

function getInvoiceFileKeys(expend = {}) {
    const keys = Array.isArray(expend.taxFileKeys)
        ? expend.taxFileKeys.filter(key => typeof key === 'string' && key.trim())
        : []

    if (typeof expend.taxFileKey === 'string' && expend.taxFileKey.trim()) {
        keys.push(expend.taxFileKey)
    }

    return Array.from(new Set(keys))
}

function applyInvoiceStatusFilter(queryConditions, invoiceStatus) {
    if (invoiceStatus === 'has') {
        queryConditions.$or = [
            { taxFileKey: { $exists: true, $nin: [null, ''] } },
            { 'taxFileKeys.0': { $exists: true } }
        ]
    } else if (invoiceStatus === 'none') {
        queryConditions.$and = [
            {
                $or: [
                    { taxFileKey: { $exists: false } },
                    { taxFileKey: null },
                    { taxFileKey: '' }
                ]
            },
            { 'taxFileKeys.0': { $exists: false } }
        ]
    } else if (invoiceStatus !== '') {
        return false
    }

    return true
}

function parseDateRange(startTime, endTime, label) {
    if ((startTime && !endTime) || (!startTime && endTime)) {
        return { error: `${label}起始时间必须同时传` }
    }
    if (!startTime && !endTime) {
        return { start: null, end: null }
    }

    const start = new Date(startTime)
    const end = new Date(endTime)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return { error: `${label}格式错误` }
    }
    if (start > end) {
        return { error: `${label}范围无效` }
    }

    return { start, end }
}

function isValidObjectId(id) {
    return /^[a-f\d]{24}$/i.test(String(id || ''))
}

function sanitizeArchiveName(name = '') {
    return String(name)
        .replace(/[\\/:*?"<>|\x00-\x1f]/g, '_')
        .trim() || '发票文件'
}

function getUniqueArchiveName(name, usedNames) {
    const safeName = sanitizeArchiveName(name)
    const extension = path.extname(safeName)
    const baseName = path.basename(safeName, extension)
    let result = safeName
    let index = 2

    while (usedNames.has(result.toLowerCase())) {
        result = `${baseName}_${index}${extension}`
        index += 1
    }

    usedNames.add(result.toLowerCase())
    return result
}

const expendTypeDict = [
    { id: 0, value: '人工'},
    { id: 1, value: '采购'},
    { id: 2, value: '差旅'}
]
const sourceDict = [
    { id: 1, value: 'CRT' },
    { id: 2, value: 'CUG' },
    { id: 3, value: 'ZHLH' }
]
const settlementTypeDict = [
    { id: 1, value: '报账' },
    { id: 2, value: '转账' }
]
// 创建支出
exports.createExpend = async (req, res) => {
    try {
        const { userId } = req.auth
        const { projectId, amount, fileKey, expendDate, remark, expendType, wishAuditUser, sourceId, settlementType } = req.body
        if (!projectId || !amount || !expendDate || !fileKey || !wishAuditUser || (!expendType && expendType !== 0) || !sourceId || !settlementType) {
            return res.json({
                code: -1,
                msg: '请将参数补全！'
            })
        }
        if (!validAmount(amount, { zero: false })) return res.status(400).json({ code: -1, msg: '支出金额须大于零且最多两位小数' })
        const project = await Project.findById(projectId)
        if (!project) {
            return res.json({
                code: -1,
                msg: '项目不存在！'
            })
        }
        const expendTypeName = expendTypeDict.find(item => item.id === expendType).value
        const sourceName = sourceDict.find(item => item.id === sourceId).value
        const settlementTypeName = settlementTypeDict.find(item => item.id === settlementType).value
        const expend = new Expend({
            projectId,
            amount,
            remark,
            fileKey,
            expendType,
            expendDate,
            createUser: userId,
            wishAuditUser,
            projectName: project.projectName,
            expendTypeName,
            sourceId,
            settlementType,
            sourceName,
            settlementTypeName
        })
        expend.project = project
        await expend.save()
        res.json({
            code: 0,
            data: {
                expendId: expend._id,
                createTime: expend.createTime
            }
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '创建失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 获取支出列表
exports.getExpendList = async (req, res) => {
    try {
        const { startTime, endTime, projectId, pageNum, pageSize, wishAuditUser, sourceId, invoiceStatus } = req.body
        if ((startTime && !endTime) || (!startTime && endTime)) {
            return res.status(400).json({
                code: -1,
                msg: '起始时间必须同时传'
            })
        }
        // 时间格式校验
        let start, end
        if (startTime && endTime) {
            start = new Date(startTime)
            end = new Date(endTime)
            if (isNaN(start.getTime()) || isNaN(end.getTime())) {
                return res.status(400).json({
                    code: -1,
                    msg: '时间格式错误'
                })
            }
            if (start > end) {
                return res.status(400).json({
                    code: -1,
                    msg: '时间范围无效'
                })
            }
        }

        let queryConditions = {}
        if (projectId) {
            queryConditions.projectId = projectId
        }
        // if (sourceId) {
        //     queryConditions.sourceId = sourceId
        // }
        if (sourceId !== undefined) {
            let sourceIds = []
            if (Array.isArray(sourceId)) {
                sourceIds = sourceId
            } else if (sourceId !== null && String(sourceId).trim() !== '' && String(sourceId).trim() !== '[]') {
                sourceIds = String(sourceId).split(',')
            }
            sourceIds = sourceIds
                .filter(id => id !== undefined && id !== null && String(id).trim() !== '')
                .map(id => Number(id))

            if (sourceIds.some(id => Number.isNaN(id))) {
                return res.status(400).json({
                    code: -1,
                    msg: 'sourceId格式错误'
                })
            }

            if (sourceIds.length) {
                queryConditions.sourceId = { $in: sourceIds }
            }
        }
        
        if (!applyInvoiceStatusFilter(queryConditions, invoiceStatus || '')) {
            return res.status(400).json({
                code: -1,
                msg: 'invoiceStatus格式错误'
            })
        }
        
        if (wishAuditUser) {
            queryConditions.wishAuditUser = wishAuditUser
            queryConditions.auditStatus = { $in: [0, 1] }
        }
        if (startTime && endTime) {
            queryConditions.expendDate = { $gte: start, $lte: end }
        }
         // 查询数据
        const expends = await Expend.find(queryConditions)
            .skip((Number(pageNum) - 1) * Number(pageSize))
            .limit(Number(pageSize))
            .sort({ createTime: -1 })
            .select("createTime remark amount projectName projectId fileKey expendDate expendTypeName expendType auditUserName auditTime auditStatusName auditStatus taxFileKey taxFileKeys invoiceDate wishAuditUser backFileKey sourceId sourceName settlementTypeName settlementType")
            .populate({
                path: 'createUser',
                select: 'userName'
            })
            .populate({
                path: 'project',
                select: 'projectName _id amount'
            })
        const total = await Expend.countDocuments(queryConditions)
        res.json({
            code: 0,
            data: {
                data: expends,
                pagination: {
                    pageNum,
                    pageSize,
                    total,
                    totalPages: Math.ceil(total / pageSize)
                }
            }
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '获取失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 获取单条支出详情
exports.getExpendDetail = async (req, res) => {
    try {
        const { id } = req.query

        if (!id || !isValidObjectId(id)) {
            return res.status(400).json({
                code: -1,
                msg: '支出记录ID格式错误'
            })
        }

        const expend = await Expend.findById(id)
            .select('createTime createUser project projectName projectId amount fileKey taxFileKey taxFileKeys backFileKey expendDate remark expendTypeName expendType sourceId sourceName settlementType settlementTypeName wishAuditUser auditUserName paymentUserName paymentTime auditTime auditStatus auditStatusName invoiceDate')
            .populate({
                path: 'createUser',
                select: 'userName'
            })
            .populate({
                path: 'wishAuditUser',
                select: 'userName'
            })
            .populate({
                path: 'project',
                select: 'projectName _id amount balance'
            })
            .lean()

        if (!expend) {
            return res.status(404).json({
                code: -1,
                msg: '支出记录不存在'
            })
        }

        // 同时返回新旧发票字段，兼容历史单文件数据与当前多文件数据。
        expend.taxFileKeys = getInvoiceFileKeys(expend)

        res.json({
            code: 0,
            data: expend
        })
    } catch (err) {
        res.status(500).json({
            code: -1,
            msg: '获取支出详情失败:' + (err.message || '未知错误')
        })
    }
}


// 获取 CRT 发票列表
exports.getInvoiceList = async (req, res) => {
    try {
        const {
            startTime,
            endTime,
            createStartTime,
            createEndTime,
            invoiceStatus = '',
            minAmount,
            maxAmount,
            pageNum = 1,
            pageSize = 10
        } = req.body || {}

        const currentPage = Number(pageNum)
        const currentPageSize = Number(pageSize)

        if (!Number.isInteger(currentPage) || currentPage < 1 ||
            !Number.isInteger(currentPageSize) || currentPageSize < 1 || currentPageSize > 100) {
            return res.status(400).json({
                code: -1,
                msg: '分页参数格式错误'
            })
        }

        const invoiceDateRange = parseDateRange(startTime, endTime, '开票日期')
        if (invoiceDateRange.error) {
            return res.status(400).json({
                code: -1,
                msg: invoiceDateRange.error
            })
        }

        const createDateRange = parseDateRange(createStartTime, createEndTime, '创建时间')
        if (createDateRange.error) {
            return res.status(400).json({
                code: -1,
                msg: createDateRange.error
            })
        }

        const queryConditions = {
            sourceId: CRT_SOURCE_ID
        }

        const amountRange = {}
        for (const [value, operator] of [[minAmount, '$gte'], [maxAmount, '$lte']]) {
            if (value === undefined || value === null || value === '') continue
            if (!['string', 'number'].includes(typeof value) ||
                !/^\d+(\.\d{1,2})?$/.test(String(value)) ||
                !Number.isFinite(Number(value))) {
                return res.status(400).json({ code: -1, msg: '请输入有效金额，最多两位小数' })
            }
            amountRange[operator] = Number(value)
        }
        if (amountRange.$gte !== undefined && amountRange.$lte !== undefined &&
            amountRange.$gte > amountRange.$lte) {
            return res.status(400).json({ code: -1, msg: '最低金额不能大于最高金额' })
        }
        if (Object.keys(amountRange).length) queryConditions.amount = amountRange

        if (invoiceDateRange.start) {
            queryConditions.invoiceDate = {
                $gte: invoiceDateRange.start,
                $lte: invoiceDateRange.end
            }
        }

        if (createDateRange.start) {
            queryConditions.createTime = {
                $gte: createDateRange.start,
                $lte: createDateRange.end
            }
        }

        if (!applyInvoiceStatusFilter(queryConditions, invoiceStatus)) {
            return res.status(400).json({
                code: -1,
                msg: '发票状态格式错误'
            })
        }

        const [invoices, total] = await Promise.all([
            Expend.find(queryConditions)
                .skip((currentPage - 1) * currentPageSize)
                .limit(currentPageSize)
                .sort({ invoiceDate: -1, createTime: -1 })
                .select('createTime createUser projectName projectId amount remark taxFileKey taxFileKeys invoiceDate sourceId sourceName')
                .populate({
                    path: 'createUser',
                    select: 'userName'
                }),
            Expend.countDocuments(queryConditions)
        ])

        res.json({
            code: 0,
            data: {
                data: invoices,
                pagination: {
                    pageNum: currentPage,
                    pageSize: currentPageSize,
                    total,
                    totalPages: Math.ceil(total / currentPageSize)
                }
            }
        })
    } catch (err) {
        res.status(500).json({
            code: -1,
            msg: '获取发票列表失败:' + (err.message || '未知错误')
        })
    }
}

// 批量下载 CRT 发票文件
exports.downloadInvoiceFiles = async (req, res) => {
    try {
        const rawIds = req.body && req.body.ids

        if (!Array.isArray(rawIds)) {
            return res.status(400).json({
                code: -1,
                msg: 'ids必须是数组'
            })
        }

        const ids = Array.from(new Set(rawIds.map(id => String(id))))

        if (!ids.length) {
            return res.status(400).json({
                code: -1,
                msg: '请选择需要下载的发票'
            })
        }
        if (ids.length > MAX_INVOICE_DOWNLOAD_COUNT) {
            return res.status(400).json({
                code: -1,
                msg: `单次最多下载${MAX_INVOICE_DOWNLOAD_COUNT}个发票文件`
            })
        }
        if (ids.some(id => !isValidObjectId(id))) {
            return res.status(400).json({
                code: -1,
                msg: '发票记录ID格式错误'
            })
        }

        const invoiceQuery = {
            _id: { $in: ids },
            sourceId: CRT_SOURCE_ID
        }
        applyInvoiceStatusFilter(invoiceQuery, 'has')

        const invoices = await Expend.find(invoiceQuery)
            .select('_id taxFileKey taxFileKeys invoiceDate createUser')
            .populate({
                path: 'createUser',
                select: 'userName'
            })
            .lean()

        if (invoices.length !== ids.length) {
            return res.status(400).json({
                code: -1,
                msg: '部分记录不存在、不属于CRT或没有发票附件，请刷新列表后重试'
            })
        }

        const invoiceMap = new Map(invoices.map(item => [String(item._id), item]))
        const orderedInvoices = ids.map(id => invoiceMap.get(id))
        const objectKeys = Array.from(new Set(orderedInvoices.flatMap(getInvoiceFileKeys)))
        if (objectKeys.length > MAX_INVOICE_DOWNLOAD_FILE_COUNT) {
            return res.status(400).json({
                code: -1,
                msg: `单次最多下载${MAX_INVOICE_DOWNLOAD_FILE_COUNT}个发票文件`
            })
        }
        const fileDocs = await File.find({ objectKey: { $in: objectKeys } })
            .select('objectKey originalName')
            .lean()
        const fileNameMap = new Map(fileDocs.map(item => [item.objectKey, item.originalName]))

        // 在输出响应前确认所有 OSS 对象都存在，避免下载到一半才返回错误。
        await Promise.all(objectKeys.map(key => ossClient.head(key)))

        const now = new Date()
        const dateText = [
            now.getFullYear(),
            String(now.getMonth() + 1).padStart(2, '0'),
            String(now.getDate()).padStart(2, '0')
        ].join('')
        const downloadName = `CRT发票_${dateText}.zip`
        const archive = archiver('zip', { zlib: { level: 6 } })
        const usedNames = new Set()

        res.status(200)
        res.setHeader('Content-Type', 'application/zip')
        res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`)

        archive.on('warning', err => {
            if (err.code !== 'ENOENT') {
                res.destroy(err)
            }
        })
        archive.on('error', err => {
            res.destroy(err)
        })
        archive.pipe(res)

        for (const objectKey of objectKeys) {
            const result = await ossClient.getStream(objectKey)
            const fallbackName = path.posix.basename(objectKey) || '发票文件'
            const originalName = fileNameMap.get(objectKey) || fallbackName
            const archiveName = getUniqueArchiveName(originalName, usedNames)
            archive.append(result.stream, { name: archiveName })
        }

        await archive.finalize()
    } catch (err) {
        if (res.headersSent) {
            res.destroy(err)
            return
        }
        res.status(500).json({
            code: -1,
            msg: '批量下载发票失败:' + (err.message || '未知错误')
        })
    }
}

exports.deleteExpend = async (req, res) => {
    try {
        const { id } = req.query
        const deletedExpend = await Expend.findOneAndDelete({
            auditStatus: { $ne: 2 }, paymentProcessing: { $ne: true }, _id: id
        })
        if (!deletedExpend) {
            return res.json({
                code: -1,
                msg: '项目不存在，删除失败'
            })
        }
        res.json({
            code: 0,
            msg: '删除成功'
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '删除失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

exports.auditExpend = async (req, res) => {
    try {
        const { userId } = req.auth
        const { id } = req.query
        const currentUser = await User.findById(userId)
        // console.error("currentUser:", currentUser)
        // if (!currentUser.editAble) {
        //     return res.json({
        //         code: -1,
        //         msg: '无权限，请联系管理员'
        //     })
        // }
        const expend = await Expend.findById(id)
        if (!expend) {
            return res.json({
                code: -1,
                msg: '支出记录不存在'
            })
        }
        if (expend.auditStatus !== 0 || expend.paymentProcessing) return res.status(409).json({ code: -1, msg: '仅可审批待审批支出' })
        expend.auditUserName = currentUser.userName
        expend.auditTime = new Date()
        expend.auditStatus = 1
        expend.auditStatusName = "已审批"
        await expend.save()
        res.json({
            code: 0,
            msg: '审批成功'
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '审批失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

exports.addTaxFile = async (req, res) => {
    try {
        const payload = req.method === 'GET' ? req.query : req.body
        const { id, taxFileKey, invoiceDate } = payload || {}
        const rawTaxFileKeys = Array.isArray(payload && payload.taxFileKeys)
            ? payload.taxFileKeys
            : payload && payload.taxFileKeys
                ? [payload.taxFileKeys]
                : []
        if (taxFileKey) {
            rawTaxFileKeys.push(taxFileKey)
        }

        const newTaxFileKeys = Array.from(new Set(rawTaxFileKeys
            .filter(key => typeof key === 'string')
            .map(key => key.trim())
            .filter(Boolean)))

        if (!id || !newTaxFileKeys.length || !invoiceDate) {
            return res.status(400).json({
                code: -1,
                msg: '请将支出记录、发票文件和开票日期补全'
            })
        }

        const parsedInvoiceDate = new Date(invoiceDate)
        if (Number.isNaN(parsedInvoiceDate.getTime())) {
            return res.status(400).json({
                code: -1,
                msg: '开票日期格式错误'
            })
        }

        const expend = await Expend.findById(id)
        if (!expend) {
            return res.status(404).json({
                code: -1,
                msg: '支出记录不存在'
            })
        }

        const mergedTaxFileKeys = Array.from(new Set([
            ...getInvoiceFileKeys(expend),
            ...newTaxFileKeys
        ]))
        if (mergedTaxFileKeys.length > MAX_INVOICE_FILES_PER_RECORD) {
            return res.status(400).json({
                code: -1,
                msg: `一条支出记录最多关联${MAX_INVOICE_FILES_PER_RECORD}个发票文件`
            })
        }

        expend.taxFileKeys = mergedTaxFileKeys
        // 保留历史单文件字段，兼容尚未升级的调用方。
        if (!expend.taxFileKey) {
            expend.taxFileKey = mergedTaxFileKeys[0]
        }
        expend.invoiceDate = parsedInvoiceDate
        await expend.save()
        res.json({
            code: 0,
            msg: '添加发票成功',
            data: {
                taxFileKeys: mergedTaxFileKeys,
                invoiceDate: expend.invoiceDate
            }
        })
    } catch (err) {
        res.status(500).json({
            code: -1,
            msg: '添加失败:' + (err.message || '未知错误')
        })
    }
}

exports.editRemark = async (req, res) => {
    try {
        const { id, remark, sourceId, settlementType } = req.body
        if (!remark) {
            return res.json({
                code: -1,
                msg: '请填写备注'
            })
        }
        const expend = await Expend.findById(id)
        if (!expend) {
            return res.json({
                code: -1,
                msg: '支出记录不存在'
            })
        }
        expend.remark = remark
        if (sourceId) {
            expend.sourceId = sourceId
            expend.sourceName = sourceDict.find(item => item.id === sourceId).value
        }
        if (settlementType) {
            expend.settlementType = settlementType
            expend.settlementTypeName = settlementTypeDict.find(item => item.id === settlementType).value
        }
        await expend.save()
        res.json({
            code: 0,
            msg: '添加备注成功'
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '添加备注失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

exports.makePayment = async (req, res) => {
    try {
        const { id, projectId, backFileKey } = req.query
        if (![id, projectId].every(isValidObjectId) || typeof backFileKey !== 'string' || !backFileKey.trim()) {
            return res.status(400).json({ code: -1, msg: '请填写正确的支出、项目和回单' })
        }
        const currentUser = await User.findById(req.auth.userId)
        const expend = await Expend.findById(id)
        if (!expend) return res.status(404).json({ code: -1, msg: '支出不存在' })
        const ownerProject = String(expend.project || expend.projectId)
        if (ownerProject !== projectId) return res.status(400).json({ code: -1, msg: '支出与项目不匹配' })
        if (expend.auditStatus === 2) return res.json({ code: 0, msg: '该支出已打款，无需重复操作' })
        if (expend.auditStatus !== 1 || !validAmount(expend.amount, { zero: false })) {
            return res.status(400).json({ code: -1, msg: '仅可对金额有效的已审批支出打款' })
        }
        if (!await Project.exists({ _id: ownerProject })) return res.status(404).json({ code: -1, msg: '项目不存在' })
        // Persist the intent before touching the balance. A retry resumes the same operation.
        const intent = await Expend.findOneAndUpdate({ _id: id, auditStatus: 1, paymentProcessing: { $ne: true } }, {
            $set: { paymentProcessing: true, backFileKey: backFileKey.trim(), paymentUserName: currentUser.userName, paymentTime: new Date() }
        }, { new: true })
        const pending = intent || await Expend.findById(id)
        if (pending.auditStatus === 2) return res.json({ code: 0, msg: '该支出已打款' })
        if (!pending.paymentProcessing || pending.auditStatus !== 1) return res.status(409).json({ code: -1, msg: '支出状态已变化，请刷新' })
        // Deduplication marker and balance deduction are one atomic document update.
        await Project.updateOne({ _id: ownerProject, appliedPaymentIds: { $ne: expend._id } }, {
            $inc: { balance: -expend.amount }, $addToSet: { appliedPaymentIds: expend._id }
        })
        if (!await Project.exists({ _id: ownerProject, appliedPaymentIds: expend._id })) throw new Error('payment not applied')
        await Expend.updateOne({ _id: id, auditStatus: 1, paymentProcessing: true }, {
            $set: { auditStatus: 2, auditStatusName: '已打款', paymentProcessing: false }
        })
        return res.json({ code: 0, msg: '打款成功' })
    } catch (err) {
        return res.status(500).json({ code: -1, msg: '打款未完成，请重试同一支出；系统将避免重复扣款' })
    }
}

// 替换支出附件：type 为 file、pay 或 tax
exports.replaceExpendAttachment = async (req, res) => {
    try {
        const { id, type, oldKey, newKey } = req.body || {}

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                code: -1,
                msg: '支出记录 ID 格式错误'
            })
        }

        if (!['file', 'pay', 'tax'].includes(type)) {
            return res.status(400).json({
                code: -1,
                msg: '附件类型错误'
            })
        }

        if (
            typeof oldKey !== 'string' || !oldKey.trim() ||
            typeof newKey !== 'string' || !newKey.trim()
        ) {
            return res.status(400).json({
                code: -1,
                msg: '新旧附件不能为空'
            })
        }

        const previousKey = oldKey.trim()
        const replacementKey = newKey.trim()

        if (previousKey === replacementKey) {
            return res.status(400).json({
                code: -1,
                msg: '新旧附件相同'
            })
        }

        // 上传接口会创建 File 记录，避免绑定不存在的文件。
        const file = await File.findOne({ objectKey: replacementKey }).lean()
        if (!file) {
            return res.status(400).json({
                code: -1,
                msg: '新附件不存在，请重新上传'
            })
        }

        const expend = await Expend.findById(id)
        if (!expend) {
            return res.status(404).json({
                code: -1,
                msg: '支出记录不存在'
            })
        }

        // TODO：在这里加入你们确定的业务权限校验。
        // 例如限制支出创建人或指定管理员操作；
        // 不能只依赖前端是否显示按钮。

        let filter
        let update

        if (type === 'file' || type === 'pay') {
            const field = type === 'file' ? 'fileKey' : 'backFileKey'
            filter = { _id: id, [field]: previousKey }
            update = { $set: { [field]: replacementKey } }
        } else {
            const keys = getInvoiceFileKeys(expend)

            if (!keys.includes(previousKey)) {
                return res.status(409).json({
                    code: -1,
                    msg: '附件已发生变化，请刷新后重试'
                })
            }

            if (keys.includes(replacementKey)) {
                return res.status(400).json({
                    code: -1,
                    msg: '该新附件已经关联到此支出'
                })
            }

            const newKeys = keys.map(key =>
                key === previousKey ? replacementKey : key
            )

            // 同时检查新旧字段，避免并发修改时覆盖别人的变更。
            filter = {
                _id: id,
                taxFileKey: expend.taxFileKey == null
                    ? { $in: [null, ''] }
                    : expend.taxFileKey,
                taxFileKeys: expend.taxFileKeys || []
            }
            update = {
                $set: {
                    taxFileKeys: newKeys,
                    taxFileKey: newKeys[0] || ''
                }
            }
        }

        const updated = await Expend.findOneAndUpdate(filter, update, {
            new: true,
            runValidators: true
        }).select('fileKey backFileKey taxFileKey taxFileKeys')

        if (!updated) {
            return res.status(409).json({
                code: -1,
                msg: '附件已发生变化，请刷新后重试'
            })
        }

        return res.json({
            code: 0,
            msg: '附件替换成功',
            data: {
                fileKey: updated.fileKey,
                backFileKey: updated.backFileKey,
                taxFileKey: updated.taxFileKey,
                taxFileKeys: getInvoiceFileKeys(updated)
            }
        })
    } catch (err) {
        return res.status(500).json({
            code: -1,
            msg: '附件替换失败：' + (err.message || '未知错误')
        })
    }
}



