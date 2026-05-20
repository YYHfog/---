'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class user extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
        user.hasMany(models.category, { foreignKey: 'user_id' });
        user.hasMany(models.account, { foreignKey: 'user_id' });
        user.hasMany(models.bill, { foreignKey: 'user_id' });
        user.hasMany(models.transfer, { foreignKey: 'user_id' });
        user.hasMany(models.SavingPlan, { foreignKey: 'user_id' });
        user.hasMany(models.budget, { foreignKey: 'user_id' });
    }
  }
  user.init({
    openid: DataTypes.STRING,
    user_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true
    },
    username: {
      type: DataTypes.STRING(50),
      allowNull: false,
      validate: {
        notEmpty: {
          msg: '用户名不能为空'
        },
        notNull: {
          msg: '用户名不能为空'
        },
        len: {
          args: [1, 50],
          msg: '用户名长度必须在1到50个字符之间'
        }
      }
    },
    avatar: {
      type: DataTypes.BLOB('long')
    },
    role: {
      type: DataTypes.TINYINT,
      allowNull: false,
      validate: {
        notNull: { msg: '用户组必须选择。' },
        notEmpty: { msg: '用户组不能为空。' },
        isIn: { args: [[0, 100]], msg: '用户组的值必须是，普通用户：0 管理员：100。' }
      }
    },
  }, {
    sequelize,
    modelName: 'user',
    tableName: 'users',
    timestamps: true
  });
  return user;
};