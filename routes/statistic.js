const express = require('express');
const router = express.Router();
const { user, category, account, bill } = require('../models');
const { success, failure } = require('../utils/responses');
const { BadRequest, NotFound } = require('http-errors');
const userAuth = require('../middlewares/user-auth');
const logger = require("../utils/logger");
const { Op } = require('sequelize');

/**
 * 统计接口
 * GET /statistics/summary?period_type=year&period=2026&type=expense
 * GET /statistics/summary?period_type=month&period=2026-03&type=income
 * @param {string} period_type - 统计周期类型，year或month，必填
 * @param {string} period - 统计周期，year格式为YYYY，month格式为YYYY-MM，必填
 * @param {string} type - 统计类型，expense或income，必填
*/
router.get('/summary', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        const { period_type, period, type } = req.query;

        // 验证参数
        if (!['year', 'month'].includes(period_type)) {
            return failure(res, new BadRequest('Invalid period_type'));
        }
        if (!['expense', 'income'].includes(type)) {
            return failure(res, new BadRequest('Invalid type'));
        }

        // 计算统计周期的开始和结束日期
        let year, month, start, end, days;
        if (period_type === 'year') {
            if (!/^\d{4}$/.test(period)) {
                return failure(res, new BadRequest('Invalid period for year'));
            }
            year = parseInt(period);
            start = new Date(Date.UTC(year, 0, 1));
            end = new Date(Date.UTC(year, 11, 31, 23, 59, 59));
        } else {
            if (!/^\d{4}-\d{2}$/.test(period)) {
                return failure(res, new BadRequest('Invalid period for month'));
            }
            [year, month] = period.split('-').map(Number);
            start = new Date(Date.UTC(year, month - 1, 1));
            end = new Date(Date.UTC(year, month, 0, 23, 59, 59));
            days = end.getDate();
        }

        // 查询指定类型的账单
        const bills = await bill.findAll({
            where: {
                user_id: opUser.user_id,
                type,
                bill_date: {
                    [Op.between]: [start, end]
                }
            },
            attributes: ['amount']
        });

        const bill_count = bills.length;
        const total = bills.reduce((sum, b) => sum + parseFloat(b.amount), 0);

        // 计算平均
        let average;
        if (period_type === 'month') {
            average = days > 0 ? total / days : 0;
        } else {
            average = total / 12;
        }

        // 计算总收入和总支出
        const incomeTotal = (await bill.sum('amount', {
            where: {
                user_id: opUser.user_id,
                type: 'income',
                bill_date: { [Op.between]: [start, end] }
            }
        })) || 0;

        const expenseTotal = (await bill.sum('amount', {
            where: {
                user_id: opUser.user_id,
                type: 'expense',
                bill_date: { [Op.between]: [start, end] }
            }
        })) || 0;

        const balance = (incomeTotal - expenseTotal).toFixed(2);

        const data = {
            bill_count,
            [`average_${type}`]: average.toFixed(2),
            total_income: incomeTotal.toFixed(2),
            total_expense: expenseTotal.toFixed(2),
            balance
        };

        return success(res, '统计成功', data);
    } catch (error) {
        logger.error(error);
        return failure(res, new BadRequest('统计失败'));
    }
});

/**
 * 线图 + 饼图统计接口
 * GET /statistics/lineAndPieChart?period_type=year&period=2026&type=expense
 * GET /statistics/lineAndPieChart?period_type=month&period=2026-03&type=income
 * @returns {object} line_chart, pieChart, progressDate
 */
router.get('/lineAndPieChart', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        const { period_type, period, type } = req.query;

        // 参数校验（与 /summary 一致）
        if (!['year', 'month'].includes(period_type)) {
            return failure(res, new BadRequest('Invalid period_type'));
        }
        if (!['expense', 'income'].includes(type)) {
            return failure(res, new BadRequest('Invalid type'));
        }

        let year, month, start, end, days;
        if (period_type === 'year') {
            if (!/^\d{4}$/.test(period)) {
                return failure(res, new BadRequest('Invalid period for year'));
            }
            year = parseInt(period);
            start = new Date(year, 0, 1);
            end = new Date(year, 11, 31, 23, 59, 59);
        } else {
            if (!/^\d{4}-\d{2}$/.test(period)) {
                return failure(res, new BadRequest('Invalid period for month'));
            }
            [year, month] = period.split('-').map(Number);
            start = new Date(year, month - 1, 1);
            end = new Date(year, month, 0, 23, 59, 59);
            days = end.getDate();
        }

        // 生成时间轴（确保无数据时也会填 0）
        const lineAxis = [];
        if (period_type === 'month') {
            for (let d = 1; d <= days; d++) {
                const dd = String(d).padStart(2, '0');
                lineAxis.push(`${year}-${String(month).padStart(2, '0')}-${dd}`);
            }
        } else {
            for (let m = 1; m <= 12; m++) {
                lineAxis.push(`${year}-${String(m).padStart(2, '0')}`);
            }
        }

        const bills = await bill.findAll({
            where: {
                user_id: opUser.user_id,
                type,
                bill_date: {
                    [Op.between]: [start, end]
                }
            },
            include: [{ model: category, attributes: ['category_id', 'name'] }],
            attributes: ['amount', 'bill_date', 'category_id']
        });

        const dateMap = {};
        const categoryMap = {};
        let total = 0;

        // 初始化线图数据
        for (const key of lineAxis) {
            dateMap[key] = 0;
        }

        for (const b of bills) {
            const amount = parseFloat(b.amount) || 0;
            total += amount;

            let key;
            const date = new Date(b.bill_date);
            const y = date.getFullYear();
            const m = String(date.getMonth() + 1).padStart(2, '0');
            const d = String(date.getDate()).padStart(2, '0');
            if (period_type === 'month') {
                key = `${y}-${m}-${d}`;
            } else {
                key = `${y}-${m}`;
            }
            if (dateMap[key] === undefined) {
                dateMap[key] = 0;
            }
            dateMap[key] += amount;

            const catId = b.category_id;
            const catName = (b.category && b.category.name) || '';
            if (!categoryMap[catId]) {
                categoryMap[catId] = { category_id: catId, category_name: catName, amount: 0 };
            }
            categoryMap[catId].amount += amount;
        }

        const line_chart = {
            date: lineAxis,  // 直接使用原数组
            value: lineAxis.map(date => {
                const val = dateMap[date] || 0;
                return Math.round(val * 100) / 100;  // 保留两位小数，返回数字
            })
        };

        const pieChart = Object.values(categoryMap).map((c) => ({
            value: parseFloat(c.amount.toFixed(2)),
            name: c.category_name || ''
        }));

        const progressDate = Object.values(categoryMap)
            .sort((a, b) => b.amount - a.amount)
            .map((c) => ({
                category_id: c.category_id,
                category_name: c.category_name,
                amount: parseFloat(c.amount.toFixed(2)),
                percentage: total > 0 ? parseFloat(((c.amount / total) * 100).toFixed(2)) : 0
            }));

        return success(res, '统计成功', { line_chart, pieChart, progressDate });
    } catch (error) {
        logger.error(error);
        return failure(res, new BadRequest('统计失败'));
    }
});

/**
 * 分类统计接口
 * GET /statistics/category?category_id=1&sort_type=amount&period_type=year&period=2026
 * GET /statistics/category?category_id=1&sort_type=time&period_type=month&period=2026-03
 * */
router.get('/category', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        const { category_id, sort_type, period_type, period } = req.query;
        // 参数校验
        if (!category_id) {
            return failure(res, new BadRequest('category_id is required'));
        }
        if (!['amount', 'time'].includes(sort_type)) {
            return failure(res, new BadRequest('Invalid sort_type'));
        }
        if (!['year', 'month'].includes(period_type)) {
            return failure(res, new BadRequest('Invalid period_type'));
        }
        let year, month, start, end;
        if (period_type === 'year') {
            if (!/^\d{4}$/.test(period)) {
                return failure(res, new BadRequest('Invalid period for year'));
            }
            year = parseInt(period);
            start = new Date(year, 0, 1);
            end = new Date(year, 11, 31, 23, 59, 59);
        } else {
            if (!/^\d{4}-\d{2}$/.test(period)) {
                return failure(res, new BadRequest('Invalid period for month'));
            }
            [year, month] = period.split('-').map(Number);
            start = new Date(year, month - 1, 1);
            end = new Date(year, month, 0, 23, 59, 59);
        }
        const bills = await bill.findAll({
            include: [{ model: account, attributes: ['name'],required: true }],
            attributes:{exclude: ['user_id','account_id','createdAt', 'updatedAt']},
            where: {
                user_id: opUser.user_id,
                category_id,
                bill_date: {
                    [Op.between]: [start, end]
                }
            },
            order: sort_type === 'amount' ? [['amount', 'DESC']] : [['bill_date', 'DESC']]
        });
        //统计金额总数
        const totalAmount = bills.reduce((sum, b) => sum + parseFloat(b.amount), 0);
        //账单类型
        const billType = bills[0] ? bills[0].type : 'expense';
        return success(res, '统计成功', { total_amount: totalAmount.toFixed(2), bill_type: billType , bills});
    } catch (error) {
        logger.error(error);
        return failure(res, new BadRequest('统计失败'));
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

module.exports = router;