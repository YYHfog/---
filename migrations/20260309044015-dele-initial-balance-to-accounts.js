'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    // remove the initial_balance column from accounts table
    await queryInterface.removeColumn('accounts', 'initial_balance');
  },

  async down (queryInterface, Sequelize) {
  }
};
