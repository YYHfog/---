const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { user, account, transfer } = require('../models');
const sequelize = require('../models').sequelize;
const { success, failure } = require('../utils/responses');
const { BadRequest, NotFound } = require('http-errors');
const userAuth = require('../middlewares/user-auth');
const logger = require("../utils/logger");


/**
 * 列表转账（分页，可按时间段）
 * GET /transfers?page=1&limit=20&start=2026-03-01&end=2026-03-31
 * @query {number} page
 * @query {number} limit
 * @query {string} start - 起始日期（含）
 * @query {string} end - 结束日期（不含）
 */
router.get('/', userAuth, async (req, res) => {
    try {
        const opUser = await getOpUser(req);
        let { page = 1, limit = 20, start, end } = req.query;
        page = parseInt(page, 10);
        limit = parseInt(limit, 10);
        if (isNaN(page) || page < 1) page = 1;
        if (isNaN(limit) || limit < 1) limit = 20;
        const offset = (page - 1) * limit;

        const whereCondition = { user_id: opUser.user_id };
        if (start) {
            whereCondition.transfer_time = { [Op.gte]: new Date(start) };
        }
        if (end) {
            whereCondition.transfer_time = whereCondition.transfer_time || {};
            whereCondition.transfer_time[Op.lt] = new Date(end);
        }

        const result = await transfer.findAndCountAll({
            where: whereCondition,
            include: [
                { model: account, as: 'fromAccount', attributes: ['name'] },
                { model: account, as: 'toAccount', attributes: ['name'] }
            ],
            order: [['transfer_time', 'DESC']],
            limit,
            offset
        });

        success(res, { transfers: result.rows, total: result.count, page, limit });
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 转账详情
 * GET /transfers/:transfer_id
 */
router.get('/:transfer_id', userAuth, async (req, res) => {
    try {
        const transferData = await getTransfer(req);
        success(res, transferData);
    } catch (error) {
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 创建转账
 * POST /transfers
 * @body {number} from_account_id
 * @body {number} to_account_id
 * @body {number} amount
 * @body {string} transfer_time
 * @body {string} remark
 */
router.post('/', userAuth, async (req, res) => {
    const t = await sequelize.transaction();
    try {
        const opUser = await getOpUser(req);
        const body = filterBody(req);
        const { from_account_id, to_account_id, amount } = body;
        const transferAmount = parseFloat(amount);
        
        if (!from_account_id || !to_account_id || isNaN(transferAmount)) {
            throw new BadRequest('必要字段缺失或无效');
        }
        if (transferAmount <= 0) {
            throw new BadRequest('转账金额必须大于0');
        }
        if (from_account_id === to_account_id) {
            throw new BadRequest('转出账户与转入账户不能相同');
        }

        // 检查账户归属并锁定行（使用事务）
        const [fromAcc, toAcc] = await Promise.all([
            account.findOne({ 
                where: { account_id: from_account_id, user_id: opUser.user_id },
                transaction: t,
                lock: t.LOCK.UPDATE 
            }),
            account.findOne({ 
                where: { account_id: to_account_id, user_id: opUser.user_id },
                transaction: t,
                lock: t.LOCK.UPDATE 
            })
        ]);
        if (!fromAcc || !toAcc) {
            throw new NotFound('指定账户不存在或无权限');
        }

        // 检查转出账户余额是否充足
        if (fromAcc.balance < transferAmount) {
            throw new BadRequest('转出账户余额不足');
        }

        // 更新转出账户余额（扣除转账金额）
        await fromAcc.decrement('balance', { by: transferAmount, transaction: t });
        
        // 更新转入账户余额（增加转账金额）
        await toAcc.increment('balance', { by: transferAmount, transaction: t });

        // 创建转账记录
        const newTransfer = await transfer.create({ user_id: opUser.user_id, ...body }, { transaction: t });

        // 提交事务
        await t.commit();
        success(res, newTransfer, '转账记录创建成功', 201);
    } catch (error) {
        // 回滚事务
        await t.rollback();
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 更新转账
 * PUT /transfers/:transfer_id
 */
router.put('/:transfer_id', userAuth, async (req, res) => {
    const t = await sequelize.transaction();
    try {
        const transferData = await getTransfer(req);
        const body = filterBody(req);
        
        if (body.from_account_id && body.to_account_id && body.from_account_id === body.to_account_id) {
            throw new BadRequest('转出账户与转入账户不能相同');
        }
        
        const opUser = await getOpUser(req);
        
        // 如果修改账户，验证归属
        if (body.from_account_id || body.to_account_id) {
            if (body.from_account_id) {
                const acc = await account.findOne({ 
                    where: { account_id: body.from_account_id, user_id: opUser.user_id },
                    transaction: t,
                    lock: t.LOCK.UPDATE 
                });
                if (!acc) throw new NotFound('转出账户不存在或无权限');
            }
            if (body.to_account_id) {
                const acc = await account.findOne({ 
                    where: { account_id: body.to_account_id, user_id: opUser.user_id },
                    transaction: t,
                    lock: t.LOCK.UPDATE 
                });
                if (!acc) throw new NotFound('转入账户不存在或无权限');
            }
        }
        
        if (body.amount && isNaN(parseFloat(body.amount))) {
            throw new BadRequest('金额必须为数字');
        }
        
        // 检查是否有金额或账户的变更
        const oldAmount = parseFloat(transferData.amount);
        const newAmount = body.amount ? parseFloat(body.amount) : oldAmount;
        const oldFromAccountId = transferData.from_account_id;
        const oldToAccountId = transferData.to_account_id;
        const newFromAccountId = body.from_account_id || oldFromAccountId;
        const newToAccountId = body.to_account_id || oldToAccountId;
        
        const amountChanged = oldAmount !== newAmount;
        const fromAccountChanged = oldFromAccountId !== newFromAccountId;
        const toAccountChanged = oldToAccountId !== newToAccountId;
        
        // 如果有金额或账户变更，需要调整账户余额
        if (amountChanged || fromAccountChanged || toAccountChanged) {
            // 获取旧的账户（用于回滚旧的转账影响）
            const oldFromAcc = await account.findOne({
                where: { account_id: oldFromAccountId, user_id: opUser.user_id },
                transaction: t,
                lock: t.LOCK.UPDATE
            });
            const oldToAcc = await account.findOne({
                where: { account_id: oldToAccountId, user_id: opUser.user_id },
                transaction: t,
                lock: t.LOCK.UPDATE
            });
            
            if (!oldFromAcc || !oldToAcc) {
                throw new NotFound('原账户不存在或无权限');
            }
            
            // 回滚旧转账的影响：原转出账户加回金额，原转入账户扣除金额
            await oldFromAcc.increment('balance', { by: oldAmount, transaction: t });
            await oldToAcc.decrement('balance', { by: oldAmount, transaction: t });
            
            // 获取新的账户（如果是同一个账户变更，可能已经获取过）
            let newFromAcc, newToAcc;
            if (fromAccountChanged) {
                newFromAcc = await account.findOne({
                    where: { account_id: newFromAccountId, user_id: opUser.user_id },
                    transaction: t,
                    lock: t.LOCK.UPDATE
                });
                if (!newFromAcc) throw new NotFound('新转出账户不存在或无权限');
            } else {
                newFromAcc = oldFromAcc;
            }
            
            if (toAccountChanged) {
                newToAcc = await account.findOne({
                    where: { account_id: newToAccountId, user_id: opUser.user_id },
                    transaction: t,
                    lock: t.LOCK.UPDATE
                });
                if (!newToAcc) throw new NotFound('新转入账户不存在或无权限');
            } else {
                newToAcc = oldToAcc;
            }
            
            // 检查新转出账户余额是否充足
            if (newFromAcc.balance < newAmount) {
                throw new BadRequest('新转出账户余额不足');
            }
            
            // 应用新转账的影响：新转出账户扣除金额，新转入账户增加金额
            await newFromAcc.decrement('balance', { by: newAmount, transaction: t });
            await newToAcc.increment('balance', { by: newAmount, transaction: t });
        }
        
        // 更新转账记录
        await transferData.update(body, { transaction: t });
        
        // 提交事务
        await t.commit();
        
        // 重新获取更新后的转账记录
        const updatedTransfer = await getTransfer(req);
        success(res, updatedTransfer, '转账记录更新成功');
    } catch (error) {
        // 回滚事务
        await t.rollback();
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 删除转账
 * DELETE /transfers/:transfer_id
 */
router.delete('/:transfer_id', userAuth, async (req, res) => {
    const t = await sequelize.transaction();
    try {
        const transferData = await getTransfer(req);
        const opUser = await getOpUser(req);
        const transferAmount = parseFloat(transferData.amount);
        
        // 获取转出和转入账户并锁定
        const [fromAcc, toAcc] = await Promise.all([
            account.findOne({
                where: { account_id: transferData.from_account_id, user_id: opUser.user_id },
                transaction: t,
                lock: t.LOCK.UPDATE
            }),
            account.findOne({
                where: { account_id: transferData.to_account_id, user_id: opUser.user_id },
                transaction: t,
                lock: t.LOCK.UPDATE
            })
        ]);
        
        if (!fromAcc || !toAcc) {
            throw new NotFound('相关账户不存在或无权限');
        }
        
        // 回滚转账影响：转出账户加回金额，转入账户扣除金额
        await fromAcc.increment('balance', { by: transferAmount, transaction: t });
        await toAcc.decrement('balance', { by: transferAmount, transaction: t });
        
        // 删除转账记录
        await transferData.destroy({ transaction: t });
        
        // 提交事务
        await t.commit();
        
        success(res, null, '转账记录删除成功');
    } catch (error) {
        // 回滚事务
        await t.rollback();
        logger.error(error);
        failure(res, error);
    }
});

/**
 * 查询并校验转账属于当前用户
 */
async function getTransfer(req) {
    const { transfer_id } = req.params;
    const opUser = await getOpUser(req);
    const data = await transfer.findOne({
        where: { transfer_id, user_id: opUser.user_id },
        include: [
            { model: account, as: 'fromAccount', attributes: ['name'] },
            { model: account, as: 'toAccount', attributes: ['name'] }
        ],
        attributes: { exclude: ['user_id'] }
    });
    if (!data) {
        throw new NotFound(`ID: ${transfer_id} 的转账记录未找到`);
    }
    return data;
}

/**
 * 过滤请求体，仅保留允许的字段
 */
function filterBody(req) {
    return {
        from_account_id: req.body.from_account_id,
        to_account_id: req.body.to_account_id,
        amount: req.body.amount,
        transfer_time: req.body.transfer_time,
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