'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('bills', {
      bill_id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER.UNSIGNED
      },
      user_id: {
        allowNull: false,
        type: Sequelize.INTEGER.UNSIGNED,
        references:{
          model:'users',
          key:'user_id'
        },
        onUpdate:'CASCADE',
        onDelete:'RESTRICT'
      },
      account_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: {
          model: 'accounts',
          key: 'account_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      category_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: {
          model: 'categories',
          key: 'category_id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      amount: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
      },
      type: {
        type: Sequelize.ENUM('income', 'expense','transfer'),
        allowNull: false
      },
      bill_date: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      remark: {
        type: Sequelize.STRING(500),
        allowNull: true
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });

    // 添加索引
    await queryInterface.addIndex('bills', ['user_id']);
    await queryInterface.addIndex('bills', ['account_id']);
    await queryInterface.addIndex('bills', ['category_id']);
    await queryInterface.addIndex('bills', ['type']);
    await queryInterface.addIndex('bills', ['bill_date']);
    
    // 复合索引，常用于查询用户某个时间段的账单
    await queryInterface.addIndex('bills', ['user_id', 'bill_date']);
    
    // 复合索引，用于查询用户某个账户的账单
    await queryInterface.addIndex('bills', ['user_id', 'account_id']);
    
    // 复合索引，用于查询用户某个分类的账单
    await queryInterface.addIndex('bills', ['user_id', 'category_id']);
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('bills');
  }
};