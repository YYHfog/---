'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.bulkInsert('budgets', [
      {
        user_id: 2,
        category_id: 1,
        amount: 1000.00,
        remark: '2026年3月的预算',
        budget_month: '2026-03-01',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        user_id: 2,
        category_id: 2,
        amount: 2000.00,
        remark: '2026年3月的预算',
        budget_month: '2026-03-01',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        user_id: 2,
        category_id: null,
        amount: 3000.00,
        remark: '2026年3月的总预算）',
        budget_month: '2026-03-01',
        createdAt: new Date(),
        updatedAt: new Date()
      }

    ]);
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add commands to revert seed here.
     *
     * Example:
     * await queryInterface.bulkDelete('People', null, {});
     */
  }
};
