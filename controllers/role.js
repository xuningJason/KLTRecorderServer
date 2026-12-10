const Role = require('../models/Role')

// 新建角色
exports.createRole = async (req, res) => {
    try {
        const { name, menus, type } = req.body
        
        if (!name || !type) {
            return res.json({
                code: -1,
                msg: '请将参数补全'
            })
        }
        const roleObj = {
            name,
            type,
            menus
        }
        
        const role = new Role(roleObj)
        
        await role.save()
        
        res.json({
            code: 0,
            data: {
                roleId: role._id,
                createdTime: role.createdTime
            }
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '角色创建失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 获取角色详情
exports.getRoleDetail = async (req, res) => {
    try {
        const { id } = req.query
        
        const role = await Role.findById(id).populate('menus')
        
        if (!role) {
            return res.json({
                code: -1,
                msg: '角色不存在'
            })
        }
        
        res.json({
            code: 0,
            data: role
        })
        
    } catch (err) {
        res.json({
            code: -1,
            msg: '获取角色详情失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 编辑角色
exports.updateRole = async (req, res) => {
    try {
        const { id, name, menus, type } = req.body
        
        if (!name || !type) {
            return res.json({
                code: -1,
                msg: '请将参数补全'
            })
        }
        
        const role = await Role.findByIdAndUpdate(id,
            {
                $set: {
                    name,
                    type,
                    menus
                }
            },
            { new: true }
        )
        
        if (!role) {
            return res.json({
                code: -1,
                msg: '角色不存在'
            })
        }
        
        res.json({
            code: 0,
            data: role
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '编辑角色失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 获取所有角色
exports.getRoleList = async (req, res) => {
    try {
        const roles = await Role.find().populate('menus')
        res.json({
            code: 0,
            data: roles
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '获取角色列表失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}





