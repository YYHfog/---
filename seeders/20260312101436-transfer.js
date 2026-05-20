'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.bulkInsert('transfers', [
      {
        user_id:2,
        from_account_id:1,
        to_account_id:2,
        amount:800.00,
        transfer_time:new Date(),
        remark:'转账备注',
        createdAt: new Date(), 
        updatedAt: new Date()
      },
      {
        user_id:2,
        from_account_id:2,
        to_account_id:3,
        amount:1000.60,
        transfer_time:new Date(),
        remark:'转账备注1',
        createdAt: new Date(), 
        updatedAt: new Date()
      },
      {
        user_id:2,
        from_account_id:3,
        to_account_id:4,
        amount:10.00,
        transfer_time:new Date(),
        remark:'转账备注2',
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
