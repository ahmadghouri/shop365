const request = require('supertest');
const { useTestDatabase } = require('./helpers/db');
const { createUser, UserRole } = require('./helpers/fixtures');
const app = require('../src/app');

useTestDatabase();

it('saves an emptied email and address, and leaves fields that were not sent', async () => {
  const { user, token } = await createUser({
    role: UserRole.RESTAURANT_ADMIN,
    name: 'Owner',
    email: 'owner@example.com',
    address: 'Main Road, Haroonabad',
  });
  const update = async (body) =>
    (await request(app).put(`/api/update/${user._id}`).set('Authorization', `Bearer ${token}`).send(body)).body.user;

  expect(await update({ name: 'New owner' })).toMatchObject({
    name: 'New owner',
    email: 'owner@example.com',
    address: 'Main Road, Haroonabad',
  });
  expect(await update({ email: '', address: '' })).toMatchObject({ name: 'New owner', email: '', address: '' });
  // The mobile app sends the parts of an address instead.
  expect(await update({ address: '', street: 'Street 1', city: 'Haroonabad' })).toMatchObject({
    address: 'Street 1, Haroonabad',
  });
});
