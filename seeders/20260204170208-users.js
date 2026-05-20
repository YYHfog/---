'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.bulkInsert('Users',[
      {openid:1234,username:'admin',role:100,createdAt:new Date(),updatedAt:new Date()},
      {openid:5678,username:'菈乌玛',role:0,createdAt:new Date(),updatedAt:new Date()}
    ])
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add commands to revert seed here.
     *
     * Example:
     * await queryInterface.bulkDelete('People', null, {});
     */
  }
};
