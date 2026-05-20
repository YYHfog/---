'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class bill extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      bill.belongsTo(models.user, { foreignKey: 'user_id' });
      bill.belongsTo(models.account, { foreignKey: 'account_id' });
      bill.belongsTo(models.category, { foreignKey: 'category_id' });
      bill.belongsTo(models.SavingPlan, { foreignKey: 'plan_id', as: 'saving_plan' });
    }
  }
  bill.init({
    bill_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false
    },
    user_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false
    },
    account_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false
    },
    category_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false
    },
    plan_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true
    },
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0.00
    },
    type: {
      type: DataTypes.ENUM('income', 'expense'),
      allowNull: false,
      validate: {
        isIn: {
          args: [['income', 'expense']],
          msg: '账单类型必须是 income 或 expense'
        },
        notNull: {
          msg: '账单类型不能为空'
        }
      }
    },
    bill_date: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    remark: {
      type: DataTypes.STRING(500),
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'bill',
    tableName: 'bills',
    timestamps: true
  });
  return bill;
};