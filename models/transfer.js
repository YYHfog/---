'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class transfer extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      transfer.belongsTo(models.user, { foreignKey: 'user_id' });
      transfer.belongsTo(models.account, { foreignKey: 'from_account_id', as: 'fromAccount' });
      transfer.belongsTo(models.account, { foreignKey: 'to_account_id', as: 'toAccount' });
    }
  }
  transfer.init({
    transfer_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false
    },
    user_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false
    },
    from_account_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false
    },
    to_account_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false
    },
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0.00
    },
    transfer_time: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    remark: {
      type: DataTypes.STRING(200),
      allowNull: true,
      defaultValue: 'success'
    }
  }, {
    sequelize,
    modelName: 'transfer',
    tableName: 'transfers',
    timestamps: true
  });
  return transfer;
};