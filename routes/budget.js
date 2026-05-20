const express = require('express');
const router = express.Router();
const { user, category, budget, bill } = require('../models');
const { success, failure } = require('../utils/responses');
const { BadRequest, NotFound } = require('http-errors');
const userAuth = require('../middlewares/user-auth');
const logger = require("../utils/logger");
const { Op } = require('sequelize');

/**
 * 创建或更新预算
 * POST /budgets
 * @param {number} budget_id - 预算ID，可选（如果提供则更新，否则创建）
 * @param {number} category_id - 分类ID，可选
 * @param {number} amount - 预算金额，必填
 * @param {string} budget_month - 预算月份，格式为YYYY-MM-01，必填
 * 逻辑：如果提供了budget_id，则更新对应的预算记录；否则创建新的预算记录。
 * */
router.post('/', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        const { budget_id, category_id, amount, budget_month } = filterBody(req);

        if (!amount || !budget_month) {
            throw new BadRequest('amount and budget_month are required');
        }

        // 检查budget_month格式，应该是YYYY-MM-01
        const monthDate = new Date(budget_month);
        if (isNaN(monthDate.getTime()) || monthDate.getDate() !== 1) {
            throw new BadRequest('budget_month must be the first day of the month, e.g., 2025-04-01');
        }

        if (budget_id) {
            // 更新逻辑
            const existingBudget = await budget.findOne({
                where: { budget_id, user_id: opUser.user_id }
            });

            if (!existingBudget) {
                throw new NotFound('Budget not found');
            }

            await existingBudget.update({
                amount: amount !== undefined ? amount : existingBudget.amount
            });

            success(res, '预算更新成功', existingBudget);
        } else {
            // 创建逻辑
            if (!category_id) {
                throw new BadRequest('category_id is required for creating budget');
            }

            // 检查分类是否存在且为支出类型
            const cat = await category.findOne({ where: { category_id } });
            if (!cat) {
                throw new NotFound('Category not found');
            }
            if (cat.type !== 'expense') {
                throw new BadRequest('Only expense categories are allowed for budget creation');
            }

            const newBudget = await budget.create({
                user_id: opUser.user_id,
                category_id: category_id,
                amount,
                budget_month
            });

            success(res, '预算创建成功', newBudget);
        }
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 查询某月预算列表（饼状图和进度图数据）
 * GET /budgets
 * @param {string} month - 月份，格式为YYYY-MM，必填
 * 逻辑：返回饼状图数据（支出分类的预算金额）和进度图数据（支出分类的预算与实际支出）。
 * */
router.get('/', userAuth, async (req, res) => {
    try {
        const { month } = req.query;
        const opUser = await getOpUser(req);

        if (!month) {
            throw new BadRequest('month is required');
        }

        // 计算月份日期范围
        const startDate = new Date(month + '-01');
        const endDate = new Date(startDate);
        endDate.setMonth(endDate.getMonth() + 1);

        // 获取所有支出分类
        const expenseCategories = await category.findAll({
            where: { type: 'expense' }
        });

        const pieData = [];
        const progressData = [];

        for (const cat of expenseCategories) {
            // 获取预算金额
            const budgetRecord = await budget.findOne({
                where: { user_id: opUser.user_id, category_id: cat.category_id, budget_month: month }
            });
            const budgetAmount = budgetRecord ? parseFloat(budgetRecord.amount) : 0;

            // 获取实际支出金额
            const expenseAmount = await bill.sum('amount', {
                where: {
                    user_id: opUser.user_id,
                    category_id: cat.category_id,
                    type: 'expense',
                    bill_date: { [Op.gte]: startDate, [Op.lt]: endDate }
                }
            }) || 0;

            // 饼状图数据（略过预算 0 的分类）
            if (budgetAmount > 0) {
                pieData.push({
                    value: budgetAmount,
                    name: cat.name
                });
            }

            // 进度图数据
            if (budgetAmount > 0) {
                progressData.push({
                    budget_id: budgetRecord ? budgetRecord.budget_id : null,
                    category_id: cat.category_id,
                    name: cat.name,
                    percentage: Math.min((expenseAmount / budgetAmount) * 100).toFixed(2),
                    expense: expenseAmount.toFixed(2),
                    budget: budgetAmount.toFixed(2),
                    remaining: (budgetAmount - expenseAmount).toFixed(2),
                    isOverBudget: expenseAmount > budgetAmount
                });
            }
        }

        success(res, 'Budget data retrieved successfully', { pieData, progressData });
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 查询某月预算总额和总支出
 * GET /budgets/total?month=YYYY-MM
 * @param {string} month - 月份，格式为YYYY-MM，必填
 * 逻辑：计算当前登录用户指定月份的预算总金额（包含所有分类）和总支出金额。
 * */
router.get('/total', userAuth, async (req, res) => {
    try {
        const { month } = req.query;
        const opUser = await getOpUser(req);

        if (!month) {
            throw new BadRequest('month is required');
        }

        // 计算预算总金额
        const totalBudget = await budget.sum('amount', {
            where: { user_id: opUser.user_id, budget_month: month }
        });

        // 计算当月总支出
        const startDate = new Date(month + '-01');
        const endDate = new Date(startDate);
        endDate.setMonth(endDate.getMonth() + 1);

        const totalExpense = await bill.sum('amount', {
            where: {
                user_id: opUser.user_id,
                type: 'expense', // 支出
                bill_date: { [Op.gte]: startDate, [Op.lt]: endDate }
            }
        });

        //计算剩余,取2位小数
        const remaining = ((totalBudget || 0) - (totalExpense || 0)).toFixed(2);

        //是否超支
        const isOverBudget = remaining < 0;

        success(res, 'Total budget and expense retrieved successfully', {
            totalAmount: totalBudget || 0,
            totalExpense: totalExpense || 0,
            remaining: remaining || 0,
            isOverBudget: isOverBudget
        });
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 查询某月某分类下的预算详情，若无返回空数据
 * GET /budgets/categories?budget_month=YYYY-MM&category_id=xxx
 * @param {string} budget_month - 预算月份，格式为YYYY-MM，必填
 * @param {number} category_id - 分类ID，必填
 * */
router.get('/categories', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        const { budget_month, category_id } = req.query;

        if (!budget_month) {
            throw new BadRequest('budget_month is required');
        }

        if (!category_id) {
            throw new BadRequest('category_id is required');
        }

        //检查该分类类型是否属于支出分类
        const cat = await category.findOne({ where: { category_id } });
        if (!cat) {
            throw new NotFound('Category not found');
        }
        if (cat.type !== 'expense') {
            throw new BadRequest('Only expense categories are allowed for budget retrieval');
        }

        const budgetRecord = await budget.findOne({
            attributes: {exclude:['user_id', 'createdAt', 'updatedAt']},
            where: { budget_month, category_id, user_id: opUser.user_id },
            include: [{ model: category, attributes: ['name'] }]
        });
        if (!budgetRecord) {
            return success(res, 'No budget record found for the specified month and category', null);
        }
        success(res, 'Budget record retrieved successfully', budgetRecord);
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
})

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
 */
function filterBody(req) {
    return {
        budget_id: req.body.budget_id,
        category_id: req.body.category_id,
        amount: req.body.amount,
        budget_month: req.body.budget_month
    };
}

module.exports = router;