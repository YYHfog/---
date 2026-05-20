const jwt = require('jsonwebtoken')

/**
 * 简单登录检测中间件
 * 若请求头没有 token 或者 token 验证失败，直接返回 303 状态，
 * 表示客户端需要重定向到登录页面或重新认证。
 */
module.exports = (req, res, next) => {
    const { token } = req.headers;

    // 没有 token 视为未登录
    if (!token) {
        // 303 See Other 通常和 Location 头一起使用，前端可根据需要处理
        return res.sendStatus(303);
    }

    try {
        const decode = jwt.verify(token, process.env.SECRET);
        req.openid = decode.openid; // 解析出的 openid 挂载
        return next();
    } catch (err) {
        // token 无效或过期同样当作未登录处理
        return res.sendStatus(303);
    }
}