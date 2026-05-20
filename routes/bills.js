const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { user, bill, sequelize, account, category, transfer, SavingPlan } = require('../models');
const { success, failure } = require('../utils/responses');
const { BadRequest, NotFound } = require('http-errors');
const userAuth = require('../middlewares/user-auth');
const logger = require("../utils/logger");

/**
 * 列表账单（分页，按月），返回结果中会追加当月的转账记录，转账项带有 isTransfer: true 标记
 * GET /bills?page=1&limit=20&month=2026-03
 * @query {number} page - 页码，默认 1
 * @query {number} limit - 每页条数，默认 20
 * @query {string} month - 月份，格式为 YYYY-MM
 */
router.get('/', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        let { page = 1, limit = 20, month } = req.query;
        page = parseInt(page, 10);
        limit = parseInt(limit, 10);
        if (isNaN(page) || page < 1) page = 1;
        if (isNaN(limit) || limit < 1) limit = 20;
        const offset = (page - 1) * limit;

        // 默认当前月
        if (!month) {
            const now = new Date();
            month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        }
        const [year, mon] = month.split('-');
        const startDate = new Date(year, mon - 1, 1);
        const endDate = new Date(year, mon, 1);

        const whereCondition = {
            user_id: opUser.user_id,
            bill_date: { [Op.between]: [startDate, endDate] },
        };

        // 分页查询账单
        const result = await bill.findAndCountAll({
            attributes: { exclude: ['user_id', 'account_id', 'category_id'] },
            include: [
                { model: account, attributes: ['name'] },
                { model: category, attributes: ['name'] }
            ],
            where: whereCondition,
            order: [['bill_date', 'DESC']],
            limit,
            offset
        });

        // 先把返回的 Sequelize 实例转换为纯对象，并标记为非转账项
        const billRows = result.rows.map(b => {
            const obj = b.get({ plain: true });
            obj.isTransfer = false;
            return obj;
        });

        // 统计该月的总收入和总支出
        const totals = await bill.findAll({
            attributes: [
                'type',
                [sequelize.fn('sum', sequelize.col('amount')), 'total']
            ],
            where: { ...whereCondition, type: ['income', 'expense'] },
            group: ['type']
        });
        let totalIncome = 0, totalExpense = 0;
        totals.forEach(t => {
            const typ = t.get('type');
            const tot = parseFloat(t.get('total')) || 0;
            if (typ === 'income') totalIncome = tot;
            else if (typ === 'expense') totalExpense = tot;
        });

        // 统计每日收入和支出
        const dailyStats = await bill.findAll({
            attributes: [
                [sequelize.fn('DATE', sequelize.col('bill_date')), 'date'],
                'type',
                [sequelize.fn('sum', sequelize.col('amount')), 'total']
            ],
            where: { ...whereCondition, type: ['income', 'expense'] },
            group: ['date', 'type'],
            order: [[sequelize.literal('date'), 'ASC']]
        });
        const dailyMap = {};
        dailyStats.forEach(d => {
            const dt = d.get('date');
            const typ = d.get('type');
            const tot = parseFloat(d.get('total')) || 0;
            if (!dailyMap[dt]) dailyMap[dt] = { income: 0, expense: 0 };
            dailyMap[dt][typ] = tot;
        });

        // 按日期分组返回账单，并添加每日统计
        const grouped = billRows.reduce((acc, b) => {
            const key = b.bill_date ? b.bill_date.toISOString().split('T')[0] : 'unknown';
            if (!acc[key]) {
                acc[key] = {
                    bills: [],
                    income: dailyMap[key]?.income || 0,
                    expense: dailyMap[key]?.expense || 0
                };
            }
            acc[key].bills.push(b);
            return acc;
        }, {});

        // 查询同一时间段的转账记录，并合并到返回结果中，标记 isTransfer: true
        const transferList = await transfer.findAll({
            where: {
                user_id: opUser.user_id,
                transfer_time: { [Op.between]: [startDate, endDate] }
            },
            include: [
                { model: account, as: 'fromAccount', attributes: ['name'] },
                { model: account, as: 'toAccount', attributes: ['name'] }
            ],
            order: [['transfer_time', 'DESC']]
        });
        transferList.forEach(t => {
            const key = t.transfer_time ? t.transfer_time.toISOString().split('T')[0] : 'unknown';
            if (!grouped[key]) {
                grouped[key] = {
                    bills: [],
                    income: dailyMap[key]?.income || 0,
                    expense: dailyMap[key]?.expense || 0
                };
            }
            const transferItem = {
                isTransfer: true,
                transfer_id: t.transfer_id,
                amount: t.amount,
                remark: t.remark,
                transfer_time: t.transfer_time,
                fromAccount: t.fromAccount,
                toAccount: t.toAccount,
                createdAt: t.createdAt,
                updatedAt: t.updatedAt
            };
            grouped[key].bills.push(transferItem);
        });

        // 对每个日期组内根据时间戳进行降序排序，确保账单与转账混合后依旧按时间排列
        Object.values(grouped).forEach(g => {
            g.bills.sort((a, b) => {
                const ta = a.bill_date || a.transfer_time;
                const tb = b.bill_date || b.transfer_time;
                return new Date(tb) - new Date(ta);
            });
        });

        success(res, {
            bills: grouped,
            totalIncome,
            totalExpense,
            total: result.count,
            page,
            limit,
            month
        });
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 搜索账单，模糊搜索备注
 * GET /bills/search?q=关键词&page=1&limit=20&month=2026-03
 * @query {string} q - 搜索关键词，模糊匹配备注
 * @query {number} page - 页码，默认 1
 * @query {number} limit - 每页条数，默认 20
 * @query {string} month - 月份，格式为 YYYY-MM
 * */
router.get('/search', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        let { q, page = 1, limit = 20, month } = req.query;
        page = parseInt(page, 10);
        limit = parseInt(limit, 10);
        if (isNaN(page) || page < 1) page = 1;
        if (isNaN(limit) || limit < 1) limit = 20;
        const offset = (page - 1) * limit;
        if (!q) {
            throw new BadRequest('搜索关键词不能为空');
        }

        // 月份过滤（可选）
        let whereCondition = {
            user_id: opUser.user_id,
            remark: { [Op.like]: `%${q}%` }
        };
        if (month) {
            const [year, mon] = month.split('-');
            const startDate = new Date(year, mon - 1, 1);
            const endDate = new Date(year, mon, 1);
            whereCondition.bill_date = { [Op.between]: [startDate, endDate] };
        }

        const result = await bill.findAndCountAll({
            attributes: { exclude: ['user_id', 'account_id', 'category_id'] },
            include: [
                { model: account, attributes: ['name'] },
                { model: category, attributes: ['name'] }
            ],
            where: whereCondition,
            order: [['bill_date', 'DESC']],
            limit,
            offset
        });

        success(res, {
            bills: result.rows,
            total: result.count,
            page,
            limit
        });

    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 详情
 * GET /bills/:bill_id
 * @param {number} bill_id - 账单ID
 */
router.get('/:bill_id', userAuth, async (req, res) => {
    try {
        const billData = await getBill(req);
        if (billData.plan_id) {
            // 如果关联了储蓄计划，查询计划名称
            const planData = await sequelize.models.SavingPlan.findOne({
                where: { plan_id: billData.plan_id },
                attributes: ['plan_name']
            });
            if (planData) {
                const billObj = billData.get({ plain: true });
                billObj.plan_name = planData.plan_name;
                success(res, billObj);
            }
        } else {
            success(res, billData);
        }
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});


/**
 * 创建账单
 * POST /bills
 * @body {number} account_id - 账户ID
 * @body {number} category_id - 分类ID
 * @body {number} amount - 金额
 * @body {string} type - 类型，值为 'income' 或 'expense'
 * @body {string} bill_date - 账单日期，格式为 ISO 8601，如 2026-03-15T14:30:00Z
 * @body {string} remark - 备注，最长 500 字符
 */
router.post('/', userAuth, async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const opUser = await getOpUser(req);
        const body = filterBody(req);

        const requireFields = ['account_id', 'category_id', 'amount', 'type', 'bill_date']
        for (const field of requireFields) {
            if (!body[field]) {
                throw new BadRequest(`字段${field}缺失`)
            }
        }

        const amountNum = parseFloat(body.amount)
        if (isNaN(amountNum) || amountNum <= 0) {
            throw new BadRequest('金额必须为正数');
        }
        if (!['income', 'expense', 'transfer'].includes(body.type)) {
            throw new BadRequest('类型必须为 income, expense 或 transfer');
        }

        const accountData = await account.findOne({
            where: { account_id: body.account_id, user_id: opUser.user_id },
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!accountData) {
            throw new NotFound('账户不存在');
        }
        //支出账户的账户余额必须大于等于支出金额
        if (body.type === 'expense') {
            const balance = parseFloat(accountData.balance) || 0;
            const amount = parseFloat(body.amount) || 0;
            const creditLimit = parseFloat(accountData.total_credit_limit) || 0;

            // 非信用卡账户：仅校验余额
            if (accountData.type !== 1) {
                if (balance < amount) {
                    throw new BadRequest('账户余额不足');
                }
            }
            // 信用卡账户：校验 余额+信用额度
            else {
                const totalAvailable = balance + creditLimit;
                if (totalAvailable < amount) {
                    throw new BadRequest('账户余额不足，且信用额度不足以覆盖差额');
                }
            }
        }

        // 检查分类类型是否匹配
        if (body.type !== 'transfer') {
            const categoryData = await category.findOne({
                where: { category_id: body.category_id, user_id: opUser.user_id },
                transaction
            });
            if (!categoryData) {
                throw new NotFound('分类不存在');
            }
            if (categoryData.type !== body.type) {
                throw new BadRequest('分类类型与账单类型不匹配');
            }
        }

        const newBill = await bill.create({
            user_id: opUser.user_id,
            ...body
        }, { transaction });

        // 7. 更新账户余额（信用卡余额为负数时，支出减少余额（更负），收入增加余额）
        let newBalance = parseFloat(accountData.balance);
        if (body.type === 'expense') {
            newBalance -= amountNum;
        } else if (body.type === 'income') {
            newBalance += amountNum;
        }
        await accountData.update({ balance: newBalance }, { transaction });

        await transaction.commit();

        success(res, newBill, '账单创建成功', 201);
    } catch (error) {
        await transaction.rollback()
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 更新账单
 * PUT /bills/:bill_id
 * @body {number} account_id - 账户ID
 * @body {number} category_id - 分类ID
 * @body {number} amount - 金额
 * @body {string} type - 类型，值为 'income' 或 'expense'
 * @body {string} bill_date - 账单日期，格式为 ISO 8601
 * @body {string} remark - 备注，最长 500 字符
 */
router.put('/:bill_id', userAuth, async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const billData = await getBill(req); // 假设已校验权限
        const body = filterBody(req);
        const opUser = await getOpUser(req);

        // 校验参数
        if (body.type && !['income', 'expense'].includes(body.type)) {
            throw new BadRequest('类型必须为 income 或 expense');
        }
        if (body.amount && (isNaN(parseFloat(body.amount)) || parseFloat(body.amount) <= 0)) {
            throw new BadRequest('金额必须为正数');
        }

        // 获取更新前后数据
        const oldAmount = parseFloat(billData.amount);
        const oldType = billData.type;
        const oldAccountId = billData.account_id;

        // 更新账单（注意：update 可能返回更新后的实例，若需使用则重新赋值）
        await billData.update(body, { transaction });

        // 获取更新后的数据（优先使用 body，其次原值）
        const newAmount = body.amount ? parseFloat(body.amount) : oldAmount;
        const newType = body.type || oldType;
        const newAccountId = body.account_id || oldAccountId;

        // 如果无任何影响余额的变化，直接成功
        if (newAmount === oldAmount && newType === oldType && newAccountId === oldAccountId) {
            await transaction.commit();
            return success(res, billData, '账单更新成功');
        }

        // 定义符号函数：收入为正，支出为负
        const sign = (type) => type === 'income' ? 1 : -1;

        // 辅助函数：调整账户余额
        const adjustBalance = async (accountId, delta) => {
            if (Math.abs(delta) < 1e-9) return;
            const acc = await account.findOne({
                where: { account_id: accountId, user_id: opUser.user_id },
                transaction,
                lock: transaction.LOCK.UPDATE  // 加锁防止并发问题
            });
            if (!acc) throw new BadRequest(`账户 ${accountId} 不存在或无权访问`);
            const newBalance = parseFloat(acc.balance) + delta;
            // 可选：校验余额不能为负（根据业务决定）
            await acc.update({ balance: newBalance }, { transaction });
        };

        // 1. 撤销原账户影响
        await adjustBalance(oldAccountId, -sign(oldType) * oldAmount);
        // 2. 应用新账户影响
        await adjustBalance(newAccountId, sign(newType) * newAmount);

        await transaction.commit();
        success(res, billData, '账单更新成功');
    } catch (error) {
        await transaction.rollback();
        logger.error(error);
        failure(res, error);
    }
});


/* * 删除账单
 * DELETE /bills/:bill_id
 * @param {number} bill_id - 账单ID
 */
router.delete('/:bill_id', userAuth, async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const billData = await getBill(req);
        const opUser = await getOpUser(req);

        const amount = parseFloat(billData.amount);
        const type = billData.type;
        const accountId = billData.account_id;
        const planId = billData.plan_id;

        // 1. 调整账户余额（撤销账单影响）
        const accountData = await account.findOne({
            where: { account_id: accountId, user_id: opUser.user_id }, // 确保账户属于当前用户
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!accountData) {
            throw new BadRequest('账户不存在或无权访问');
        }
        let balance = parseFloat(accountData.balance);
        if (type === 'income') {
            balance -= amount;       // 删除收入账单：余额减少
        } else if (type === 'expense') {
            balance += amount;       // 删除支出账单：余额增加
        }
        await accountData.update({ balance }, { transaction });

        console.log('planId', planId)
        // 2. 如果关联储蓄计划，更新计划已完成金额
        if (planId) {
            console.log('if planId', planId)
            const planData = await SavingPlan.findOne({
                where: { plan_id: planId },
                transaction,
                lock: transaction.LOCK.UPDATE
            });
            console.log('planData', planData)
            if (planData) {
                console.log('if planData', planData)
                await planData.decrement('current_amount', {
                    by: amount,
                    transaction
                });
            }
        }

        // 3. 删除账单
        await billData.destroy({ transaction });

        await transaction.commit();
        success(res, null, '账单删除成功');
    } catch (error) {
        await transaction.rollback();
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 查询并校验账单属于当前用户
 */
async function getBill(req) {
    const { bill_id } = req.params;
    const opUser = await getOpUser(req);
    const data = await bill.findOne({
        attributes: { exclude: ['user_id'] },
        include: [
            { model: account, attributes: ['account_id', 'name', 'balance'] },
            { model: category, attributes: ['name'] }
        ],
        where: { bill_id, user_id: opUser.user_id }
    });
    if (!data) {
        throw new NotFound(`ID: ${bill_id} 的账单未找到`);
    }
    return data;
}

/**
 * 过滤请求体，仅保留允许的字段
 */
function filterBody(req) {
    return {
        account_id: req.body.account_id,
        category_id: req.body.category_id,
        amount: req.body.amount,
        type: req.body.type,
        bill_date: req.body.bill_date,
        remark: req.body.remark
    };
}

/**
 * 获取当前登录用户
 */
async function getOpUser(req) {
    const opUser = await user.findOne({ where: { openid: req.openid } });
    if (!opUser) {
        throw new NotFound(`openid: ${req.openid} 的用户未找到`);
    }
    return opUser;
}

module.exports = router;