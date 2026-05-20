const express = require('express');
const router = express.Router();
const { user, category, bill } = require('../models');
const { success, failure } = require('../utils/responses');
const { BadRequest, NotFound } = require('http-errors');
const userAuth = require('../middlewares/user-auth');
const logger = require("../utils/logger");

/**
 * 获取支出/收入分类列表
 * GET /categories/type/:type
 * @param {string} type - 分类类型，值为 'income' 或 'expense'
 * */
router.get('/type/:type', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        // 正确获取路由参数
        const { type } = req.params;

        // 可选：校验参数合法性
        if (!['income', 'expense'].includes(type)) {
            throw new Error('分类类型只能是 income 或 expense');
        }

        const categoryList = await category.findAndCountAll({
            attributes: { exclude: ['user_id'] },
            where: { user_id: opUser.user_id, type: type },
            order: [['category_id', 'ASC'], ['sort_order', 'ASC']]
        });
        success(res, { categoryList: categoryList.rows, total: categoryList.count });
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 获取分类详情
 * GET /categories/:category_id
 * @param {number} category_id - 分类ID
 * */
router.get('/:category_id', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        const { category_id } = req.params;

        const existingCategory = await category.findOne({
            attributes: { exclude: ['user_id'] },
            where: { category_id, user_id: opUser.user_id }
        });
        if (!existingCategory) {
            throw new NotFound('分类不存在或无权限访问');
        }

        success(res, existingCategory);
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 创建分类
 * POST /categories
 * @body {string} name - 分类名称
 * @body {string} type - 分类类型，值为 'income' 或 'expense'
 * @body {number} sort_order - 排序号，默认 0
 */
router.post('/', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        const { name, type, sort_order = 0 } = filterBody(req);

        if (!name || !type) {
            throw new BadRequest('分类名称和类型不能为空');
        }
        if (!['income', 'expense'].includes(type)) {
            throw new BadRequest('分类类型必须为 income 或 expense');
        }

        const newCategory = await category.create({
            user_id: opUser.user_id,
            name,
            type,
            sort_order
        });

        success(res, newCategory, '分类创建成功');
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 更新分类
 * PUT /categories/:category_id
 * @param {number} category_id - 分类ID
 * @body {string} name - 分类名称
 * @body {string} type - 分类类型，值为 'income' 或 'expense'
 * @body {number} sort_order - 排序号
 */
router.put('/:category_id', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        const { category_id } = req.params;
        const { name, type, sort_order } = filterBody(req);

        const existingCategory = await category.findOne({
            where: { category_id, user_id: opUser.user_id }
        });
        if (!existingCategory) {
            throw new NotFound('分类不存在或无权限访问');
        }

        if (type && !['income', 'expense'].includes(type)) {
            throw new BadRequest('分类类型必须为 income 或 expense');
        }

        await existingCategory.update({
            ...(name && { name }),
            ...(type && { type }),
            ...(sort_order !== undefined && { sort_order })
        });

        success(res, existingCategory, '分类更新成功');
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 删除分类
 * DELETE /categories/:category_id
 * @param {number} category_id - 分类ID
 */
router.delete('/:category_id', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        const { category_id } = req.params;

        const existingCategory = await category.findOne({
            where: { category_id, user_id: opUser.user_id }
        });
        if (!existingCategory) {
            throw new NotFound('分类不存在或无权限访问');
        }

        // 检查该分类下是否存在账单
        const billCount = await bill.count({
            where: { category_id, user_id: opUser.user_id }
        });
        if (billCount > 0) {
            throw new BadRequest(`该分类下仍存在 ${billCount} 条账单`);
        }

        await existingCategory.destroy();
        success(res, null, '分类删除成功');
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 获取当前登录用户
 * @param req
 * @returns {Promise<Model<any, TModelAttributes>>}
 */
async function getOpUser(req) {
    const opUser = await user.findOne({ where: { openid: req.openid } });
    if (!opUser) {
        throw new NotFound(`openid: ${req.openid} 的用户未找到`);
    }
    return opUser;
}

/**
 * 过滤请求体，仅保留允许的字段
 * @param req
 * */
function filterBody(req) {
    return {
        name: req.body.name,
        type: req.body.type,
        sort_order: req.body.sort_order
    };
}

module.exports = router;