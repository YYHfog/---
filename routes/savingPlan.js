const express = require('express');
const router = express.Router();
const { user, SavingPlan, bill, account, category } = require('../models');
const { success, failure } = require('../utils/responses');
const { BadRequest, NotFound } = require('http-errors');
const userAuth = require('../middlewares/user-auth');
const logger = require("../utils/logger");

/**
 * 查询储蓄计划列表
 * GET /saving-plans
*/
router.get('/', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        const plans = await SavingPlan.findAll({
            attributes: { exclude: ['user_id', 'created_at', 'updated_at'] },
            where: { user_id: opUser.user_id },
            order: [['created_at', 'DESC']]
        });
        const now = new Date();
        //计算当前金额占比目标金额
        plans.forEach(plan => {
            if (new Date(plan.end_date) > now) {
                if (plan.current_amount >= plan.target_amount) {
                    plan.status = 1; // 进行中且已完成
                    plan.update({ status: 1 });
                } else {
                    plan.status = 2; // 进行中且未完成
                    plan.update({ status: 2 });
                }
            } else if (new Date(plan.end_date) < now) {//过期
                if (plan.current_amount >= plan.target_amount) {
                    plan.status = 3; // 已过期且已完成
                    plan.update({ status: 3 });
                } else {
                    plan.status = 4; // 已过期且未完成
                    plan.update({ status: 4 });
                }
            }

            if (plan.target_amount > 0) {
                plan.dataValues.progress = ((plan.current_amount / plan.target_amount) * 100).toFixed(2) + '%';
                if (parseFloat(plan.dataValues.progress) > 100) {
                    plan.dataValues.progress = '100%';
                }
            } else {
                plan.dataValues.progress = 0;
            }
        });
        return success(res, '查询成功', plans);
    } catch (error) {
        logger.error(error);
        return failure(res, new BadRequest('查询失败'));
    }
});

/**
 * 查询计划详情，及关联的账单列表
 * GET /saving-plans/:plan_id?page=1&limit=20
*/
router.get('/:plan_id', userAuth, async (req, res) => {
    try {
        const plan = await getSavingPlan(req);
        let { page = 1, limit = 20 } = req.query;
        page = parseInt(page, 10);
        limit = parseInt(limit, 10);
        if (isNaN(page) || page < 1) page = 1;
        if (isNaN(limit) || limit < 1) limit = 20;
        const offset = (page - 1) * limit;

        const bills = await bill.findAndCountAll({
            attributes: { exclude: ['user_id', 'account_id', 'category_id', 'plan_id'] },
            include: [
                { model: account, attributes: ['name'] },
                { model: category, attributes: ['name'] }
            ],
            where: { plan_id: plan.plan_id },
            order: [['bill_date', 'DESC']],
            limit,
            offset
        });

        // 计算进度
        const progress = plan.target_amount > 0 ? ((plan.current_amount / plan.target_amount) * 100).toFixed(2) : 0;

        success(res, '查询成功', {
            plan: {
                ...plan.toJSON(),
                progress
            },
            bills: bills.rows,
            total: bills.count,
            page,
            limit
        });
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});



/**
 * 删除计划
 * DELETE /saving-plans/:plan_id
*/
router.delete('/:plan_id', userAuth, async (req, res) => {
    try {
        const plan = await getSavingPlan(req);
        await plan.destroy();
        success(res, '计划删除成功');
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 存一笔，并自动更新计划的当前金额
 * POST /saving-plans/bills
 * @param {number} plan_id 关联的储蓄计划ID
 * @param {number} amount 账单金额
 * @param {string} bill_date 账单日期,格式为YYYY-MM-DD hh:mm
 * @param {number} account_id 账户ID
 * @param {number} category_id 分类ID
 * @param {string} remark 备注
 * @param {number} bill_id 账单ID，可选（如果提供则更新，否则创建）
 * */
router.post('/bills', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        const { plan_id, amount, bill_date, account_id, category_id, remark, bill_id } = req.body;

        if (!plan_id || !amount || !bill_date || !account_id || !category_id) {
            throw new BadRequest('plan_id, amount, bill_date, account_id 和 category_id 不能为空');
        }

        const plan = await SavingPlan.findOne({ where: { plan_id, user_id: opUser.user_id } });
        if (!plan) {
            throw new NotFound(`plan_id: ${plan_id} 的计划未找到`);
        }

        // 校验分类类型是否属于'income'
        const categoryData = await category.findOne({ where: { category_id, user_id: opUser.user_id } });
        if (!categoryData) {
            throw new NotFound(`category_id: ${category_id} 的分类未找到`);
        }
        if (categoryData.type !== 'income') {
            throw new BadRequest(`category_id: ${category_id} 的分类类型必须为 'income'`);
        }

        if (bill_id) {
            const existingBill = await bill.findOne({
                where: { bill_id, user_id: opUser.user_id, plan_id: plan.plan_id }
            });

            if (!existingBill) {
                throw new NotFound(`bill_id: ${bill_id} 的账单未找到`);
            }

            const oldAccountId = existingBill.account_id;
            const oldAmount = parseFloat(existingBill.amount);
            const newAmount = parseFloat(amount);
            const amountDiff = newAmount - oldAmount;

            const newAccount = await account.findOne({
                where: { account_id, user_id: opUser.user_id }
            });
            if (!newAccount) {
                throw new NotFound(`account_id: ${account_id} 的账户不存在`);
            }

            // 更新账单记录
            await existingBill.update({
                account_id: account_id,
                category_id: category_id,
                amount: amount,
                bill_date: bill_date,
                remark: remark || existingBill.remark
            });

            // 更新计划当前金额
            const newCurrentAmount = parseFloat(plan.current_amount) + amountDiff;
            await plan.update({ current_amount: newCurrentAmount });

            //更新账户余额
            if (oldAccountId === account_id) {
                // 同一账户，直接调整差值
                await account.increment('balance', { by: amountDiff, where: { account_id: oldAccountId } });
            } else {
                // 不同账户：旧账户减少旧金额，新账户增加新金额
                await account.decrement('balance', { by: oldAmount, where: { account_id: oldAccountId } });
                await account.increment('balance', { by: newAmount, where: { account_id: account_id } });
            }

            success(res, '账单更新成功', {
                bill: existingBill,
                plan: {
                    ...plan.toJSON(),
                    current_amount: newCurrentAmount
                }
            });
        } else {
            //创建新账单
            const newBill = await bill.create({
                user_id: opUser.user_id,
                account_id: account_id,
                category_id: category_id,
                plan_id: plan.plan_id,
                type: 'income',
                amount: amount,
                bill_date: bill_date,
                remark: remark
            });

            //更新计划当前金额
            const newCurrentAmount = parseFloat(plan.current_amount) + parseFloat(amount);
            await plan.update({ current_amount: newCurrentAmount });

            //增加对应账户余额
            const accountData = await account.findOne({
                where: { account_id: account_id, user_id: opUser.user_id },
            });
            if (!accountData) {
                throw new NotFound('账户不存在');
            }
            await accountData.increment('balance', { by: amount });

            success(res, '账单创建成功', {
                bill: newBill,
                plan: {
                    ...plan.toJSON(),
                    current_amount: newCurrentAmount
                }
            });
        }
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 增加或修改计划
 * POST /saving-plans (plan_id为空时创建，否则更新)
 * @param {string} name 计划名称
 * @param {number} target_amount 目标金额
 * @param {number} current_amount 当前金额
 * @param {string} start_date 开始日期,格式为YYYY-MM-DD
 * @param {string} end_date 结束日期
 * @param {string} remark 备注
*/
router.post('/', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        const body = filterRequestBody(req);

        if (!body.plan_name || !body.target_amount) {
            throw new BadRequest('计划名称和目标金额不能为空');
        }
        if (isNaN(parseFloat(body.target_amount))) {
            throw new BadRequest('目标金额必须为数字');
        }
        if (parseFloat(body.target_amount) <= 0) {
            throw new BadRequest('目标金额必须大于0');
        }

        // 判断是否为修改操作
        if (body.plan_id) {
            // 修改现有计划
            const plan = await SavingPlan.findOne({
                attributes: { exclude: ['user_id'] },
                where: { plan_id: body.plan_id, user_id: opUser.user_id }
            });

            if (!plan) {
                throw new NotFound(`plan_id: ${body.plan_id} 的计划未找到`);
            }

            await plan.update({
                plan_name: body.plan_name || plan.plan_name,
                target_amount: body.target_amount ? parseFloat(body.target_amount) : plan.target_amount,
                current_amount: body.current_amount ? parseFloat(body.current_amount) : plan.current_amount,
                start_date: body.start_date || plan.start_date,
                end_date: body.end_date || plan.end_date,
                remark: body.remark || plan.remark
            });

            success(res, '计划更新成功', plan);
        } else {
            // 创建新计划
            const newPlan = await SavingPlan.create({
                user_id: opUser.user_id,
                plan_name: body.plan_name,
                target_amount: body.target_amount,
                current_amount: body.current_amount || 0,
                start_date: body.start_date || new Date(),
                end_date: body.end_date || new Date(),
                remark: body.remark
            });

            success(res, '计划创建成功', newPlan, 201);
        }
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});


/**
 * 查询并校验计划是否存在且属于当前用户
*/
async function getSavingPlan(req) {
    const opUser = await getOpUser(req);
    const { plan_id } = req.params;
    const data = await SavingPlan.findOne({
        attributes: { exclude: ['user_id'] },
        where: { plan_id, user_id: opUser.user_id }
    });
    if (!data) {
        throw new NotFound(`plan_id: ${plan_id} 的计划未找到`);
    }
    return data;
}

/** 
 * 获取当前登录用户
 */
async function getOpUser(req) {
    const opUser = await user.findOne({ where: { openid: req.openid } });
    if (!opUser) {
        throw new NotFound(`openid: ${req.user_id} 的用户未找到`);
    }
    return opUser;
}

/**
 * 过滤请求体，只保留允许的字段
*/
function filterRequestBody(req) {
    return {
        plan_id: req.body.plan_id,
        plan_name: req.body.plan_name,
        target_amount: req.body.target_amount,
        current_amount: req.body.current_amount,
        start_date: req.body.start_date,
        end_date: req.body.end_date,
        remark: req.body.remark
    };
}

module.exports = router;