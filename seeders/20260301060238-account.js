'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.bulkInsert('Accounts', [
      { 
        user_id:2,
        name:'现金',
        type:0,
        balance:671.25,
        createdAt: new Date(), 
        updatedAt: new Date() 
      },
      { 
        user_id:2,
        name:'信用卡1',
        type:1,
        balance:-1400.23,
        total_credit_limit:2000,
        statement_date:15,
        repayment_date:15,
        createdAt: new Date(), 
        updatedAt: new Date() 
      },
      { 
        user_id:2,
        name:'XX基金',
        type:2,
        balance:587.55,
        invest_date:'2026/1/1',
        end_date:'2027/1/1',
        createdAt: new Date(), 
        updatedAt: new Date() 
      },
      { 
        user_id:2,
        name:'其他账户',
        type:3,
        balance:2735.25,
        createdAt: new Date(), 
        updatedAt: new Date() 
      },
    ])
  },

  async down(queryInterface, Sequelize) {

  }
};
