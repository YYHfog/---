const express = require('express');
const router = express.Router();
const axios = require('axios');
const { user } = require('../models');
const { success, failure } = require('../utils/responses');
const { BadRequest, NotFound } = require('http-errors');
const jwt = require('jsonwebtoken');
const userAuth = require('../middlewares/user-auth');
const logger = require("../utils/logger");
const moment = require('moment');
const { v4:uuidv4 } = require('uuid');


/**
 * 微信小程序登录
 * POST /wechat/sign_in
 * */
router.post('/sign_in', async (req, res) => {
    try {
        const { code } = req.body;
        if (!code) {
            throw new BadRequest('请提供微信登录 code');
        }

        // 通过 code 获取微信用户 openid
        const response = await axios.get('https://api.weixin.qq.com/sns/jscode2session', {
            params: {
                appid: process.env.WECHAT_APPID,
                secret: process.env.WECHAT_SECRET,
                js_code: code,
                grant_type: 'authorization_code'
            }
        });

        const { errcode, errmsg, openid } = response.data;

        if (errcode) {
            throw new BadRequest('微信登录失败' + errmsg);
        }

        //查找或创建用户
        let opUser = await user.findOne({
            where: { openid: openid }
        })

        if (!opUser) {
            const key = uuidv4()

            opUser = await user.create({
                avatar:'https://ts1.tc.mm.bing.net/th/id/OIP-C.cOGWW9rkRh9SRE3vsQJrZQAAAA?w=193&h=193&c=8&rs=1&qlt=90&o=6&dpr=2&pid=3.1&rm=2',
                openid: openid,
                username: `wx-${key}`,
                role: 0
            })
        }

        // 生成 JWT token（包含 openid，便于中间件验证）
        const token = jwt.sign(
            {
                openid: opUser.openid,
            },
            process.env.SECRET,
            { expiresIn: '7d' }
        );

        success(res, '登录成功。', { token });


    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
})

/**
 * 获取用户信息
 * GET /wechat/me
 */

router.get('/me', userAuth, async (req, res) => {
    try {
        const opUser = await getUser(req);
        success(res, '查询用户成功。', { opUser });
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
})

/**
 * 更新用户信息
 * put /wechat/update_info
 */
router.put('/update_info', userAuth, async (req, res) => {
    try {
        const body = filterBody(req);
        const opUser = await getUser(req);
        await opUser.update(body);

        success(res, '更新用户信息成功。', { opUser });
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 公共方法：查询当前用户
 * @param req
 * @returns {Promise<Model<any, TModelAttributes>>}
 */
async function getUser(req) {
    // 中间件将 openid 挂载到 req.openid
    const openid = req.openid;

    const opUser = await user.findOne({
        where: { openid },
        attributes: ['user_id', 'username', 'avatar', 'role']
    });

    if (!opUser) {
        throw new NotFound(`openid: ${openid} 的用户未找到。`);
    }

    return opUser;
}

/**
 * 公共方法：白名单过滤
 * @param req
 * @returns {{nickname: (string|*), sex: (number|*), company: *, introduce: *, avatar: *}}
 */
function filterBody(req) {
    return {
        username: req.body.username,
        avatar: req.body.avatar,
    };
}


module.exports = router;