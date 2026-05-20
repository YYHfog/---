'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.addColumn('saving_plans', 'current_amount', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0.00,
      comment: '当前金额'
    });
    await queryInterface.addColumn('saving_plans', 'status', {
      type: Sequelize.TINYINT,
      allowNull: false,
      defaultValue: 0,
      comment: '计划状态，0：进行中 1：已完成 2：已过期'
    });
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
  }
};
