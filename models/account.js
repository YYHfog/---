'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class account extends Model {
    static associate(models) {
      account.belongsTo(models.user, { foreignKey: 'user_id' });
      account.hasMany(models.bill, { foreignKey: 'account_id' });
      account.hasMany(models.transfer, { foreignKey: 'from_account_id', as: 'transfersFrom' });
      account.hasMany(models.transfer, { foreignKey: 'to_account_id', as: 'transfersTo' });
    }
  }
  account.init({
    account_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false
    },
    user_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false
    },
    name: {
      type: DataTypes.STRING(50),
      allowNull: false,
      validate: {
        notEmpty: {
          msg: '账户名称不能为空'
        },
        notNull: {
          msg: '账户名称不能为空'
        },
        len: {
          args: [1, 50],
          msg: '账户名称长度必须在1到50个字符之间'
        }
      }
    },
    type: {
      type: DataTypes.TINYINT,
      allowNull: false,
      defaultValue: '0',
      validate: {
        isIn: {
          args: [[0, 1, 2, 3]],
          msg: '账户类型必须是0-3之间的整数'
        },
        notNull: {
          msg: '账户类型不能为空'
        },
        isInt: {
          msg: '账户类型必须是整数'
        }
      }
    },
    balance: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0.00,
      allowNull: false,
      validate: {
        isDecimal: {
          msg: '余额必须是一个有效的数字'
        },
        notNull: {
          msg: '余额不能为空'
        }
      }
    },
    sort_order: {
      type: DataTypes.INTEGER.UNSIGNED,
      defaultValue: 0
    },
    remark: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    total_credit_limit: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
      defaultValue: null,
      validate: {
        isDecimal: {
          msg: '总信用额度必须是一个有效的数字'
        }
      }
    },
    repayment_date: {
      type: DataTypes.TINYINT,
      allowNull: true,
      defaultValue: null,
      validate: {
        isInt: {
          msg: '还款日必须是一个整数'
        },
        min: {
          args: [1],
          msg: '还款日必须在1到31之间'
        },
        max: {
          args: [31],
          msg: '还款日必须在1到31之间'
        }
      }
    },
    statement_date: {
      type: DataTypes.TINYINT,
      allowNull: true,
      defaultValue: null,
      validate: {
        isInt: {
          msg: '账单日必须是一个整数'
        },
        min: {
          args: [1],
          msg: '账单日必须在1到31之间'
        },
        max: {
          args: [31],
          msg: '账单日必须在1到31之间'
        }
      }
    },
    invest_date: {
      type: DataTypes.DATE,
      defaultValue: null,
      validate: {
        isDate: {
          msg: '投资日期必须是一个有效的日期'
        }
      }
    },
    end_date: {
      type: DataTypes.DATE,
      defaultValue: null,
      validate: {
        isDate: {
          msg: '到期日期必须是一个有效的日期'
        }
      }
    }
  }, {
    sequelize,
    modelName: 'account',
    tableName: 'accounts',
    timestamps: true
  });
  return account;
};