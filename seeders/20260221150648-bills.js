'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.bulkInsert('Bills', [
      {
        user_id: 2,
        account_id: 1,
        category_id: 1,
        amount: 50.00,
        type: 'expense',
        bill_date: new Date('2026-03-01'),
        remark: '螺蛳粉',
        createdAt: new Date(), 
        updatedAt: new Date() 
       },
       {
        user_id: 2,
        account_id: 1,
        category_id: 2,
        amount: 6.3,
        type: 'expense',
        bill_date: new Date('2026-03-07'),
        remark: '地铁',
        createdAt: new Date(), 
        updatedAt: new Date() 
       },
       {
        user_id: 2,
        account_id: 2,
        category_id: 2,
        amount: 2000,
        type: 'income',
        bill_date: new Date('2026-03-05'),
        remark: '工资',
        createdAt: new Date(), 
        updatedAt: new Date() 
       },
       {
        user_id: 2,
        account_id: 1,
        category_id: 3,
        amount: 150.00,
        type: 'expense',
        bill_date: new Date('2026-03-10'),
        remark: '纸巾',
        createdAt: new Date(), 
        updatedAt: new Date() 
       },
       {
        user_id: 2,
        account_id: 3,
        category_id: 4,
        amount: 3.21,
        type: 'income',
        bill_date: new Date('2026-03-12'),
        remark: '投资收益',
        createdAt: new Date(), 
        updatedAt: new Date() 
      },
      {
        user_id: 2,
        account_id: 1,
        category_id: 1,
        amount: 17.89,
        type: 'expense',
        bill_date: new Date('2026-03-01'),
        remark: '大盘鸡',
        createdAt: new Date(), 
        updatedAt: new Date() 
       },
       {
        user_id: 2,
        account_id: 2,
        category_id: 2,
        amount: 8,
        type: 'income',
        bill_date: new Date('2026-03-05'),
        remark: '卖书',
        createdAt: new Date(), 
        updatedAt: new Date() 
       },
       {
        user_id: 2,
        account_id: 1,
        category_id: 3,
        amount: 4.99,
        type: 'expense',
        bill_date: new Date('2026-03-10'),
        remark: '牙刷',
        createdAt: new Date(), 
        updatedAt: new Date() 
       },
       {
        user_id: 2,
        account_id: 3,
        category_id: 4,
        amount: 0.11,
        type: 'income',
        bill_date: new Date('2026-03-11'),
        remark: '投资收益',
        createdAt: new Date(), 
        updatedAt: new Date() 
      },
    ])
  },

  async down (queryInterface, Sequelize) {

  }
};
