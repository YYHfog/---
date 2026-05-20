'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  const SavingPlan = sequelize.define('SavingPlan', {
    plan_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
    },
    user_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    plan_name: {
      type: DataTypes.STRING(50),
      allowNull: false,
      validate: {
        notEmpty: {
          msg: '计划名称不能为空'
        },
        notNull: {
          msg: '计划名称不能为空'
        },
        len: {
          args: [1, 50],
          msg: '计划名称长度必须在1到50个字符之间'
        }
      }
    },
    target_amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0.00,
      get() {
        return parseFloat(this.getDataValue('target_amount')) || 0;
      }
    },
    current_amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0.00,
      get() {
        return parseFloat(this.getDataValue('current_amount')) || 0;
      }
    },
    status: {
      type: DataTypes.TINYINT,
      allowNull: false,
      defaultValue: 0,
      validate: {
        isIn: {
          args: [[1, 2, 3,4]],
          msg: '计划状态必须是1-4之间的整数'
        },
        notNull: {
          msg: '计划状态不能为空'
        },
        isInt: {
          msg: '计划状态必须是整数'
        }
      }
    },
    start_date: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    end_date: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    remark: {
      type: DataTypes.STRING(200),
      allowNull: true,
    },
  }, {
    tableName: 'saving_plans',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  });

  SavingPlan.associate = (models) => {
    SavingPlan.hasMany(models.bill, {
      foreignKey: 'plan_id',
      as: 'bills',
    });
  };

  return SavingPlan;
};