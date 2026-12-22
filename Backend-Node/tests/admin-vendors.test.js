const request = require('supertest');
const { useTestDatabase } = require('./helpers/db');
const { createUser, createBusiness, UserRole } = require('./helpers/fixtures');
const app = require('../src/app');

useTestDatabase();

it('lists vendor admins with the id that edit and delete need', async () => {
  const { token } = await createUser({ role: UserRole.ADMIN });
  const shop = await createBusiness({ name: 'Mart' });
  const { user: vendor } = await createUser({ role: UserRole.RESTAURANT_ADMIN, name: 'Owner', business_id: shop._id });
  const as = (req) => req.set('Authorization', `Bearer ${token}`);
  const list = async () => (await as(request(app).get('/api/admin/vendors'))).body.data;

  const [row] = await list();
  expect(row).toMatchObject({ id: String(vendor._id), name: 'Owner', phone_no: vendor.phone_no, business_name: 'Mart' });

  const edited = await as(request(app).put(`/api/admin/admins/${row.id}`)).send({ name: 'New owner' });
  expect(edited.status).toBe(200);
  expect((await list())[0].name).toBe('New owner');

  expect((await as(request(app).delete(`/api/admin/users/${row.id}`))).status).toBe(200);
  expect(await list()).toEqual([]);
});
