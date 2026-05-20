const express = require('express')
const { router } = require('../app')

const wechatRouter = require('../routes/admin/wechat')

// 前端路由配置
router.use('/wechat',wechatRouter)