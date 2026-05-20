'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.bulkInsert('categories', [
      {
        category_id: 1,
        user_id: 2,
        name:'餐饮',
        type:'expense',
        sort_order: 1,
        createdAt: new Date(), 
        updatedAt: new Date()
      },
      {
        category_id: 2,
        user_id: 2,
        name:'交通',
        type:'expense',
        sort_order: 2,
        createdAt: new Date(), 
        updatedAt: new Date()
      },
      {
        category_id: 3,
        user_id: 2,
        name:'工资',
        type:'income',
        sort_order: 1,
        createdAt: new Date(), 
        updatedAt: new Date()
      },
      {
        category_id: 4,
        user_id: 2,
        name:'投资收益',
        type:'income',
        sort_order: 2,
        createdAt: new Date(), 
        updatedAt: new Date()
      },
    ], {});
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
