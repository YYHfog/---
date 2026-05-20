'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('accounts', {
      account_id: {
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
      name: {
        type: Sequelize.STRING(50),
        allowNull: false
      },
      type: {
        type: Sequelize.TINYINT,
        allowNull: false,
        defaultValue:0//0:一般资金账户；1：信贷账户；2.投资账户；3：其他
      },
      balance: {
        type: Sequelize.DECIMAL(12, 2),
        defaultValue: 0.00
      },
      initial_balance: {
        type: Sequelize.DECIMAL(12, 2),
        defaultValue: 0.00
      },
      sort_order: {
        type: Sequelize.INTEGER.UNSIGNED,
        defaultValue: 0
      },
      remark: {
        type: Sequelize.STRING(200),
        allowNull: true
      },
      total_credit_limit: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: true,
        defaultValue: null
      },
      repayment_date: {
        type: Sequelize.TINYINT(2),
        allowNull: true,
        defaultValue: null
      },
      statement_date: {
        type: Sequelize.TINYINT(2),
        allowNull: true,
        defaultValue: null
      },
      invest_date:{//买入时间
        type:Sequelize.DATE,
        default:null
      },
      end_date:{//到期时间
        type:Sequelize.DATE,
        default:null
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
    await queryInterface.addIndex('accounts', ['user_id']);
    await queryInterface.addIndex('accounts', ['type']);
    await queryInterface.addIndex('accounts', ['sort_order']);
    
    // 可选：添加复合索引，如果经常按用户和类型查询
    await queryInterface.addIndex('accounts', ['user_id', 'type']);
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('accounts');
  }
};