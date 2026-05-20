'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
   await queryInterface.bulkInsert('saving_plans', [
    {
      user_id: 2,
      plan_name: '旅行基金',
      target_amount: 5000.00,
      start_date: new Date('2024-01-01'),
      end_date: new Date('2024-12-31'),
      remark: '为年底的旅行存钱',
      created_at: new Date(),
      updated_at: new Date(),
    },
    {
      user_id: 2,
      plan_name: '紧急备用金',
      target_amount: 10000.00,
      start_date: new Date('2024-02-01'),
      end_date: new Date('2025-02-01'),
      remark: '为突发事件准备的备用金',
      created_at: new Date(),
      updated_at: new Date(),
    },
   ], {});
  },

  async down (queryInterface, Sequelize) {
  }
};
