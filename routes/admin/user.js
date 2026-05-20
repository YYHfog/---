const express = require('express');
const { user } = require('../../models')
const router = express.Router();
const {
    NotFondError,
    success,
    failure
} = require('../../utils/responses')

/**
 * 查询用户列表
 * GET /admin/user
 */ 
router.get('/', async function (req, res) {
    try {
        const users = await user.findAll();
        success(res, '查询成功', { users })
    } catch (error) {
        failure(res, error)
    }
})

/**
 * 查询用户详情
 * GET /admin/user/:id
 */ 
router.get('/:user_id', async function(req, res){
    try {
        const userDetail = await getUser(req)
        success(res, '查询用户成功', { user: userDetail })
    } catch (error) {
        failure(res, error)
    }
})

/**
 * 添加用户
 * POST /admin/user
 * */ 
router.post('/',async function(req, res) {
    try {
        const body = filterBody(req)

        const newUser = await user.create(body)
        success(res, '用户添加成功', { user:newUser },201)
    } catch (error) {
        failure(res, error)
    }
})

/**
 * 删除用户
 * DELETE /admin/user/:user_id
 */ 
// router.delete('/:user_id', async function(req, res){
//     try {
//         const userData = await getUser(req)
//         await userData.destroy()
//         success(res, '用户删除成功', { user:userData })
//     } catch (error) {
//         failure(res, error)
//     }
// })

/**
 * 修改用户信息
 * PUT /admin/user/:user_id
 * */ 
router.put('/:user_id', async function(req, res){
    try {
        const userData = await getUser(req)
        const body = filterBody(req)
        await userData.update(body)
        success(res, '用户信息修改成功', { user:userData })
    } catch (error) {
        failure(res, error)
    }
})

/*公共方法：白名单过滤
  @param req
  @return {{title,content:(string|string!documentFragment!*)}}
*/
function filterBody(req) {
    return {
        username: req.body.username
    }
}

/**
 * 公共方法：查询用户
 */ 
async function getUser(req){
    const { user_id } = req.params;
    const userData = await user.findByPk(user_id)

    if(!userData){
        throw new NotFondError(`ID: ${user_id} 的用户未找到`)
    }

    return userData;
}

module.exports = router;