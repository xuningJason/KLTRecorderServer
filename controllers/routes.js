const Routes = require('../models/Routes')

// 创建路由
exports.createRoute = async (req, res) => {
    try {
        const { name, title, parentPath, path, component, icon } = req.body
        
        if (!name || !title || !path || !component || !icon) {
            return res.json({
                code: -1,
                msg: '请补全参数'
            })
        }
        
        const routeObj = {
            name,
            title,
            parentPath,
            path,
            component,
            icon
        }
        
        const route = new Routes(routeObj)
        
        await route.save()
        
        res.json({
            code: 0,
            data: {
                routeId: route._id,
                createdTime: route.createdTime
            }
        })
        
    } catch (err) {
        res.json({
            code: -1,
            msg: '菜单创建失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 删除路由
exports.deleteRoute = async (req, res) => {
    try {
        const { id } = req.query
        
        const deleteRoute = await Routes.findByIdAndDelete({
            _id: id
        })
        
        if (!deleteRoute) {
            return res.json({
                code: -1,
                msg: '菜单不存在，删除失败'
            })
        }
        res.json({
            code: 0,
            msg: '删除成功'
        })
        
    } catch (err) {
        res.json({
            code: -1,
            msg: '菜单删除失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 获取路由详情
exports.getRouteDetail = async (req, res) => {
    try {
        const { id } = req.query
        
        const route = await Routes.findById(id)
        
        if (!route) {
            return res.json({
                code: -1,
                msg: '菜单不存在'
            })
        }
        
        res.json({
            code: 0,
            data: route
        })
        
    } catch (err) {
        res.json({
            code: -1,
            msg: '获取菜单详情失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 编辑路由
exports.updateRoute = async (req, res) => {
    try {
        const { id, name, title, parentPath, path, component, icon } = req.body
        const route = await Routes.findByIdAndUpdate(id,
            {
                $set: {
                    name,
                    title,
                    parentPath,
                    path,
                    component,
                    icon
                }
            },
            { new: true }
        )
        res.json({
            code: 0,
            data: route
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '编辑菜单失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}

// 获取所有路由
exports.getRoutesList = async (req, res) => {
    try {
        const routes = await Routes.find()
        res.json({
            code: 0,
            data: routes
        })
    } catch (err) {
        res.json({
            code: -1,
            msg: '获取菜单失败:' + Object.values(err.errors || {}).map(e => e.message).join('，')
        })
    }
}











