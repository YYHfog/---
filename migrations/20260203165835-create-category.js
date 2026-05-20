'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('categories', {
      category_id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER.UNSIGNED
      },
      user_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull:false,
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
        type: Sequelize.ENUM('income', 'expense'),
        allowNull: false
      },
      sort_order: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0
      },
      icon: {
        type: Sequelize.BLOB('long'),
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

    // 添加复合唯一约束
    await queryInterface.addConstraint('categories', {
      fields: ['user_id', 'name', 'type'],
      type: 'unique',
      name: 'uk_user_name_type'
    });

    // 添加其他索引
    await queryInterface.addIndex('categories', ['user_id']);
    await queryInterface.addIndex('categories', ['type']);
    await queryInterface.addIndex('categories', ['sort_order']);
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('categories');
  }
};