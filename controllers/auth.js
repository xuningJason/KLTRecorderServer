const User = require('../models/User')
const WX_API = require('../utils/wxapi')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')
const mongoose = require('mongoose')
const Role = require('../models/Role')

// 用户登录
exports.login = async (req, res) => {
    const { code } = req.body

    try{
        // 获取 openid 和 session_key
        const response = await WX_API.code2Session(
            code,
            process.env.WX_APPID,
            process.env.WX_SECRET
        )
        


        
        const { openid, session_key } = response.data

        // 查找或创建用户
        let user = await User.findOne({ openid })
        if (!user) {
            const defaultRole = await Role.findOne({ type: 'DEFAULT' }).select('_id')
            user = new User({ openid, sessionKey: session_key, role: [defaultRole._id] })
            await user.save()
        } else {
            user.sessionKey = session_key
            await user.save()
        }
        


        // if (!user.phoneNumber) {
        //     return res.status(401).json({
        //         code: -1,
        //         msg: '请先授权登录'
        //     })
        // }

        // 生成 JWT TOKEN
        const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
            expiresIn: '7d'
        })

        res.json({ code: 0, data: { token, openid } })
    } catch (err) {

        res.status(500).json({ code: -1, msg: '登录失败' })
    }
}

// 网页端用户登录
exports.webLogin = async (req, res) => {
    const { phone, password } = req.body

    try {
        const user = await User.findOne({ phoneNumber: phone })

        if (!user || !user.password) {
            return res.json({
                code: -1,
                msg: '账号未注册或未设置密码'
            })
        }

        const isValid = await bcrypt.compare(password, user.password)
        if (!isValid) {
            return res.json({
                code: -1,
                msg: '密码错误'
            })
        }

        const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
            expiresIn: '7d'
        })

        res.json({
            code: 0,
            data: { token }
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '登录失败' + err.message
        })
    }
}

// 获取所有的用户
exports.getUserList = async (req, res) => {
    try {
        const users = await User.find().populate('role')
        
        res.json({
            code: 0,
            data: users
        })
    } catch(err) {
        res.status(500).json({
            code: -1,
            msg: '获取用户列表失败' + err.message
        })
    }
}

// 获取用户信息
exports.getUserInfo = async (req, res) => {
    try {
        const { userId } = req.auth
        const userInfo = await User.findById(userId).populate({
            path: 'role',
            populate: {
                path: 'menus'
            }
        })
            .select("-__v -sessionKey -openid -unionid")
        if (!userInfo) {
            return res.status(401).json({ code: -1, msg: '用户不存在' })
        }
        res.json({
            code: 0,
            data: userInfo
        })
    } catch (err) {
        res.status(500).json({
            code: -1,
            msg: '获取用户信息失败，请重新登录'
        })
    }
}

// 删除用户
exports.deleteUser = async (req, res) => {
    try {
        const { userId } = req.auth
        const { id } = req.query 
        const user = await User.findById(userId)
        if (!user.editAble) {
            return res.json({
                code: -1,
                msg: '无权限删除，请联系管理员处理'
            })
        }
        const deleteUser = await User.findByIdAndDelete({
            _id: id
        })
        
        if (!deleteUser) {
            return res.json({
                code: -1,
                msg: '用户不存在，删除失败'
            })
        }
        
        res.json({
            code: 0,
            msg: '删除成功'
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '删除失败，请联系管理员'
        })
    }
}

// 绑定手机号
exports.bindPhone = async (req, res) => {
    const { encryptedData, iv } = req.body
    const { userId } = req.auth

    try {
        const user = await User.findById(userId)
        if (!user) {
            return res.status(401).json({ code: -1, msg: '用户不存在' })
        }

        // 解密手机号
        const phoneInfo = WX_API.decryptPhoneNumber(
            user.sessionKey,
            encryptedData,
            iv
        )

        // 检查手机号是否已被绑定
        const existUser = await User.findOne({ phoneNumber: phoneInfo.phoneNumber })

        if (existUser) {
            return res.json({ code: -1, msg: '该手机号已绑定其他账号' })
        }

        // 更新用户手机号
        user.phoneNumber = phoneInfo.phoneNumber
        await user.save()

        res.json({ code: 0, data: { phoneNumber: phoneInfo.phoneNumber } })
    } catch (err) {
        res.status(500).json({ code: -1, msg: '绑定失败' })
    }
}

// 手动绑定手机号
exports.bindMobile = async (req, res) => {
    const { phone } = req.body
    const { userId } = req.auth

    try {

        const existUser = await User.findOne({ phoneNumber: phone })

        if (existUser) {
            return res.json({ code: -1, msg: '该手机号已绑定其他账号' })
        }
        await User.updateOne({ _id: userId }, { phoneNumber: phone })

        res.json({ code: 0, msg: '绑定成功' })
    } catch (err) {
        res.status(500).json({ code: -1, msg: '绑定失败' })
    }
}

// 修改限额 amountLimit
exports.updateAmountLimit = async (req, res) => {
    const { amountLimit, id } = req.body
    const { userId } = req.auth

    try {
        const user = await User.findById(userId)
        
        if (!user.editAble) {
            return res.json({
                code: -1,
                msg: '无权限修改，请联系管理员处理'
            })
        }
        
        await User.updateOne({ _id: id }, { amountLimit: amountLimit })

        res.json({
            code: 0,
            msg: '编辑限额成功'
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '编辑限额失败'
        })
    }
}

// 更新账号
exports.updatePassword = async (req, res) => {
    const { password, userName } = req.body
    const { userId } = req.auth
    if (!password || password.length < 8) {
        return res.json({
            code: -1,
            msg: '请输入8位以上的密码'
        })
    }
    if (!userName) {
        return res.json({
            code: -1,
            msg: '请输入用户姓名'
        })
    }
    try {
        const user = await User.findById(userId)

        if (!user) {
            return res.json({
                code: -1,
                msg: '用户不存在'
            })
        }
    
        const hashPassword = await bcrypt.hash(password, 10)

        await User.updateOne({ _id: userId }, { $set: { userName: userName, password: hashPassword } })

        res.json({
            code: 0,
            msg: '账号更新成功'
        })
    } catch (err) {
        res.status(500).json({
            code: -1,
            msg: '账号更新失败'
        })
    }
}

// 编辑用户的编辑权限
exports.updateEditable = async (req, res) => {
    const { editable, id } = req.body
    const { userId } = req.auth

    try {
        const user = await User.findById(userId)
        if (!user.editAble) {
            return res.json({
                code: -1,
                msg: '无权限修改，请联系管理员处理'
            })
        }
        await User.updateOne({ _id: id }, { editAble: editable })
        res.json({
            code: 0,
            msg: '更新编辑权限成功'
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '更新编辑权限失败'
        })
    }
}

// 编辑用户的员工权限
exports.updateEmployee = async (req, res) => {
    const { employee, id } = req.body
    const { userId } = req.auth
    
    try {
        const user = await User.findById(userId)
        if (!user.editAble) {
            return res.json({
                code: -1,
                msg: '无权限修改，请联系管理员处理'
            })
        }
        await User.updateOne({ _id: id }, { employee: employee })
        res.json({
            code: 0,
            msg: '更新编辑权限成功'
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '更新编辑权限失败'
        })
    }
}

// 给用户配置角色
exports.bindRole2User = async (req, res) => {
    try {
        const { id, roles } = req.body
        
        if (!id || !roles || (roles && !roles.length)) {
            return res.json({
                code: -1,
                msg: '请将参数补全'
            })
        }
        
        const user = await User.findByIdAndUpdate(id, 
            {
                $set: {
                    role: roles
                }
            },
            { new: true }
        )
        
        if (!user) {
            return res.json({
                code: -1,
                msg: '用户不存在'
            })
        }
        
        res.json({
            code: 0,
            data: user
        })
        
        
    } catch (err) {
        res.json({
            code: -1,
            msg: '绑定角色失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 获取用户的角色详情
exports.getUserRoleInfo = async (req, res) => {
    try {
        const { id } = req.query
        
        const user = await User.findById(id).populate('role')
        
        if (!user) {
            return res.json({
                code: -1,
                msg: '当前用户不存在'
            })
        }
        
        res.json({
            code: 0,
            data: user.role
        })
        
    } catch (err) {
        res.json({
            code: -1,
            msg: '获取用户角色失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 获取当前用户的所有菜单
exports.getAllRoutesByUser = async (req, res) => {
    try {
        const { userId } = req.auth
        
        const user = await User.findById(userId).populate({
            path: 'role',
            select: 'menus',
            populate: {
                path: 'menus'
            }
        })
        
        if (!user) {
            return res.json({
                code: -1,
                msg: '用户不存在'
            })
        }
        
        const mergedMenus = []
        const uniqueNames = new Set()
        
        user.role.forEach(item => {
            item.menus.forEach(route => {
                if (!uniqueNames.has(route.name)) {
                    uniqueNames.add(route.name)
                    mergedMenus.push(route)
                }
            })
        })
        
        res.json({
            code: 0,
            data: mergedMenus
        })
        
    } catch (err) {
        res.json({
            code: -1,
            msg: '获取用户菜单失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 重置所有人为非员工
exports.resetAllUserEmployee = async (req, res) => {
    try {
        const result = await User.updateMany(
            {},
            { $set: { employee: false } },
            { multi: true }
        )
        res.json({
            code: 0,
            msg: '重置所有用户类型成功'
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '重置所有用户类型失败'
        })
    }
}
