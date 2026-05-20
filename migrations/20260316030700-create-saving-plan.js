'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('saving_plans', {
      plan_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      user_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: {
          model: 'users',
          key: 'user_id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      plan_name: {
        type: Sequelize.STRING(50),
        allowNull: false,
        comment: '存钱计划名称',
      },
      target_amount: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        comment: '目标金额',
      },
      start_date: {
        type: Sequelize.DATE,
        allowNull: false,
        comment: '计划开始日期',
      },
      end_date: {
        type: Sequelize.DATE,
        allowNull: false,
        comment: '计划结束日期',
      },
      remark: {
        type: Sequelize.STRING(200),
        allowNull: true,
        comment: '备注',
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('saving_plans');
  },
};