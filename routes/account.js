const express = require('express');
const router = express.Router();
const { user, account, bill, category, sequelize, Op } = require('../models');
const { success, failure } = require('../utils/responses');
const { BadRequest, NotFound } = require('http-errors');
const userAuth = require('../middlewares/user-auth');
const logger = require("../utils/logger");


/**
 * 列表账户
 * GET /account
 */
router.get('/', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        const accounts = await account.findAll({
            attributes: { exclude: ['user_id'] },
            where: { user_id: opUser.user_id },
            order: [['account_id', 'ASC'], ['sort_order', 'ASC']]
        });

        // 账户类型中文名称映射
        const typeNames = {
            0: '一般资金账户',
            1: '信贷账户',
            2: '投资账户',
            3: '其他'
        };

        // 将账户按 type 分类，并统计每类总 balance
        const categorizedAccounts = accounts.reduce((acc, acct) => {
            const t = acct.type;
            if (!acc[t]) {
                acc[t] = { name: typeNames[t] || '未知', accounts: [], totalBalance: 0 };
            }
            acc[t].accounts.push(acct);
            acc[t].totalBalance += parseFloat(acct.balance) || 0;
            return acc;
        }, {});

        // 计算各类型余额汇总以及所有账户总余额
        const balancesByType = accounts.reduce((acc, acct) => {
            const t = acct.type;
            const bal = parseFloat(acct.balance) || 0;
            acc[t] = (acc[t] || 0) + bal;
            return acc;
        }, {});
        const totalBalance = Object.values(balancesByType).reduce((sum, v) => sum + v, 0);
        const formattedTotalBalance = parseFloat(totalBalance.toFixed(2)); // 数值类型，保留两位小数

        // 计算信贷账户余额为负的总和
        const negativeCreditBalance = accounts
            .filter(acct => acct.type === 1)
            .reduce((sum, acct) => {
                const bal = parseFloat(acct.balance) || 0;
                return bal < 0 ? sum + bal : sum;
            }, 0);
        const formattedNegativeCreditBalance = parseFloat(negativeCreditBalance.toFixed(2));

        //净资产
        const netAssets = totalBalance - Math.abs(negativeCreditBalance);
        const formattedNetAssets = parseFloat(netAssets.toFixed(2));

        // 返回分类后的账户列表
        success(res, '查询成功', {
            accounts: categorizedAccounts,
            balances: {
                netAssets: formattedNetAssets,//净资产
                total: formattedTotalBalance,//总资产
                negativeCredit: formattedNegativeCreditBalance//负债
            }
        });
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 获取账户列表
 * GET /account/list
 */
router.get('/list', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        const accounts = await account.findAll({
            attributes: { exclude: ['user_id', 'created_at', 'updated_at', 'end_date', 'invest_date', 'remark', 'repayment_date', 'statement_date', 'total_credit_limit'] },
            where: { user_id: opUser.user_id },
            order: [['account_id', 'ASC'], ['sort_order', 'ASC']]
        });
        success(res, '查询账户成功', { accounts });
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 详情及账单列表
 * GET /account/:account_id?page=1&limit=20
 * @query page 当前页码，默认为1
 * @query limit 每页条数，默认为20
 */
router.get('/:account_id', userAuth, async (req, res) => {
    try {
        const acct = await getAccount(req);
        const opUser = await getOpUser(req);
        let { page = 1, limit = 20 } = req.query;
        page = parseInt(page, 10);
        limit = parseInt(limit, 10);
        if (isNaN(page) || page < 1) page = 1;
        if (isNaN(limit) || limit < 1) limit = 20;
        const offset = (page - 1) * limit;

        const whereCondition = {
            user_id: opUser.user_id,
            account_id: acct.account_id
        };

        // 分页查询账单
        const result = await bill.findAndCountAll({
            attributes: { exclude: ['user_id', 'account_id', 'category_id'] },
            include: [
                { model: category, attributes: ['name'] }
            ],
            where: whereCondition,
            order: [['bill_date', 'DESC']],
            limit,
            offset,
        });

        // 统计每日收入和支出（不分页，全量）
        const dailyStats = await bill.findAll({
            attributes: [
                [sequelize.fn('DATE', sequelize.col('bill_date')), 'date'],
                'type',
                [sequelize.fn('sum', sequelize.col('amount')), 'total'],
            ],
            where: { ...whereCondition, type: ['income', 'expense'] },
            group: ['date', 'type'],
            order: [[sequelize.literal('date'), 'ASC']],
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
        const grouped = result.rows.reduce((acc, b) => {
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

        let remaining_credit = 0;
        //如果账户类型为信贷账户，计算当前剩余信用额度
        if (acct.type === 1 && acct.balance < 0) {
            const totalCreditLimit = parseFloat(acct.total_credit_limit) || 0;
            remaining_credit = totalCreditLimit + parseFloat(acct.balance);
        } else if (acct.type === 1) {
            remaining_credit = parseFloat(acct.total_credit_limit) || 0;
        }

        success(res, '查询账户成功', {
            account: acct,
            bills: grouped,
            total: result.count,
            remaining_credit: acct.type === 1 ? remaining_credit : undefined,
            page,
            limit
        });
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 创建账户
 * POST /account
 */
router.post('/', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        let body = filterBody(req);
        body = classifyAccount(body, false);
        body.user_id = opUser.user_id;
        const newAccount = await account.create(body);
        success(res, '账户创建成功', { account: newAccount }, 201);
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 更新账户
 * PUT /account/:account_id
 */
router.put('/:account_id', userAuth, async (req, res) => {
    try {
        const acct = await getAccount(req);
        let body = filterBody(req);
        body = classifyAccount(body, /*isUpdate*/ true);
        await acct.update(body);
        success(res, '账户更新成功', { account: acct });
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 删除账户
 * DELETE /account/:account_id
 */
router.delete('/:account_id', userAuth, async (req, res) => {
    try {
        const acct = await getAccount(req);

        const billCount = await bill.count({ where: { account_id: acct.account_id } });
        if (billCount > 0) {
            throw new BadRequest(`无法删除账户，仍有 ${billCount} 条相关账单`);
        }

        await acct.destroy();
        success(res, '账户删除成功', { account: acct });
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
 */
function filterBody(req) {
    // grab any potentially supplied fields; classification later determines which are used
    return {
        name: req.body.name,
        type: req.body.type,
        
        balance: parseFloat(req.body.balance) || 0,
        initial_balance: parseFloat(req.body.initial_balance) || 0,
        sort_order: parseInt(req.body.sort_order, 10) || 0,
        remark: req.body.remark,

        total_credit_limit: parseFloat(req.body.total_credit_limit) || 0,
        repayment_date: parseInt(req.body.repayment_date, 10) || null,
        statement_date: parseInt(req.body.statement_date, 10) || null,

        end_date: req.body.end_date,
        invest_date: req.body.invest_date
    };
}

/**
 * 查询并校验账户属于当前用户
 * @param req
 */
async function getAccount(req) {
    const { account_id } = req.params;
    const opUser = await getOpUser(req);
    const accountData = await account.findOne({
        exclude: ['user_id'],
        where: { account_id, user_id: opUser.user_id }
    });
    if (!accountData) {
        throw new NotFound(`ID: ${account_id} 的账户未找到`);
    }
    return accountData;
}

/**
 * 根据类型约束并过滤字段
 * @param {*} body 请求体过滤后的数据
 * @param {boolean} isUpdate 更新时允许省略某些必需字段
 */
function classifyAccount(body, isUpdate = false) {
    const type = parseInt(body.type, 10);
    if (isNaN(type) || ![0, 1, 2, 3].includes(type)) {
        throw new BadRequest('账户类型必须是 0、1、2 或 3');
    }

    const payload = {
        name: body.name,
        type,
        balance: body.balance,
        initial_balance: body.initial_balance,
        sort_order: body.sort_order,
        remark: body.remark
    };
    if (type === 0 || type === 3) {
        if (parseFloat(body.balance) < 0) {
            throw new BadRequest('账户余额不能为负数');
        }
        return payload;
    }
    if (type === 1) {
        // 信贷账户需要信用额度和账单信息
        if (!isUpdate) {
            if (body.total_credit_limit == null || body.repayment_date == null || body.statement_date == null) {
                throw new BadRequest('信贷账户需包含 total_credit_limit、repayment_date 和 statement_date');
            }
            if (body.repayment_date < 1 || body.repayment_date > 31) {
                throw new BadRequest('信贷账户的 repayment_date 在1到31之间');
            }
            if (body.statement_date < 1 || body.statement_date > 31) {
                throw new BadRequest('信贷账户的 statement_date 在1到31之间');
            }
        }

        if (body.total_credit_limit < 0) {
            throw new BadRequest('信贷账户的 total_credit_limit 不能为负数');
        }
        payload.total_credit_limit = body.total_credit_limit;
        payload.repayment_date = body.repayment_date;
        payload.statement_date = body.statement_date;
    } else if (type === 2) {
        // 投资账户需要起始和到期日期
        if (!isUpdate) {
            if (body.invest_date == null || body.end_date == null) {
                throw new BadRequest('投资账户需包含 invest_date 和 end_date');
            }
        }
        if (body.invest_date && isNaN(Date.parse(body.invest_date))) {
            throw new BadRequest('invest_date 必须是一个有效的日期');
        }
        if (body.end_date && isNaN(Date.parse(body.end_date))) {
            throw new BadRequest('end_date 必须是一个有效的日期');
        }
        if (body.invest_date > body.end_date) {
            throw new BadRequest('invest_date 不能晚于 end_date');
        }
        if (body.invest_date !== undefined) {
            payload.invest_date = body.invest_date;
        } else if (body.invest_date !== undefined) {
            payload.invest_date = body.invest_date;
        }
        if (body.end_date !== undefined) {
            payload.end_date = body.end_date;
        }
    }

    // 类型为 0 或 3 时忽略其他附加属性
    return payload;
}

module.exports = router;