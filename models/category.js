'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class category extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
        category.belongsTo(models.user, { foreignKey: 'user_id' });
        category.hasMany(models.bill, { foreignKey: 'category_id' });
        category.hasMany(models.budget, { foreignKey: 'category_id' });
    }
  }
  category.init({
      category_id: {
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
            msg: '分类名称不能为空'
          },
          notNull: {
            msg: '分类名称不能为空'
          },
          len: {
            args: [1, 50],
            msg: '分类名称长度必须在1到50个字符之间'
          }
        }
      },
      type: {
        type: DataTypes.ENUM('income', 'expense'),
        allowNull: false,
        validate: {
          isIn: {
            args: [['income', 'expense']],
            msg: '分类类型必须是 income 或 expense'
          },
          notNull: {
            msg: '分类类型不能为空'
          }
        }
      },
      sort_order: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0
      }
  }, {
    sequelize,
    modelName: 'category',
    tableName: 'categories',
    timestamps: true
  });
  return category;
};