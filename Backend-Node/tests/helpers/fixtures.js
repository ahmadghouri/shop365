const bcrypt = require('bcryptjs');
const User = require('../../src/modules/users/user.model');
const Business = require('../../src/modules/businesses/business.model');
const { generateToken } = require('../../src/utils/jwt');
const { UserRole } = require('../../src/common/enums');

let phoneCounter = 0;

/** A user of `role` and a Bearer token for it. */
async function createUser({ role = UserRole.END_USER, ...fields } = {}) {
  phoneCounter += 1;
  const user = await User.create({
    name: `User ${phoneCounter}`,
    phone_no: `0300${String(phoneCounter).padStart(7, '0')}`,
    password: await bcrypt.hash('Password123', 4),
    role,
    ...fields,
  });
  return { user, token: generateToken({ id: user._id }) };
}

const createBusiness = (fields = {}) =>
  Business.create({ name: 'Madina Super Store', type: 'grocery', ...fields });

module.exports = { createUser, createBusiness, UserRole };
