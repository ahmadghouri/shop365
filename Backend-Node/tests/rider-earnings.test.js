const request = require('supertest');
const { useTestDatabase } = require('./helpers/db');
const { createUser, createBusiness } = require('./helpers/fixtures');
const app = require('../src/app');
const Order = require('../src/modules/orders/order.model');
const Rider = require('../src/modules/riders/rider.model');
const { generateToken } = require('../src/utils/jwt');

useTestDatabase();

it("pays a rider the fee for Shop365 deliveries only, never for their own shop's", async () => {
  const business = await createBusiness({ name: 'Mart' });
  const rider = await Rider.create({ name: 'Asif', phone_no: '03001234567', business_id: business._id });
  const token = generateToken({ rid: rider._id.toString() });
  const { user } = await createUser({ name: 'Bilal' });
  const delivered = (fields) =>
    Order.create({
      user_id: user._id,
      business_id: business._id,
      rider_id: rider._id,
      total_price: 1000,
      delivery_fee: 50,
      status: 'delivered',
      delivered_at: new Date(),
      ...fields,
    });
  // A shop delivery made before this rule still has the fee recorded as earning.
  await delivered({ delivery_mode: 'restaurant', rider_earning: 50 });
  await delivered({ delivery_mode: 'restaurant' });
  await delivered({ delivery_mode: 'platform', rider_earning: 50 });
  const get = async (path) =>
    (await request(app).get(`/api/rider${path}`).set('Authorization', `Bearer ${token}`).expect(200)).body;

  const wallet = (await get('/wallet')).data;
  expect(wallet.earnings.total).toBe(50);
  expect(wallet.cash_collected.total).toBe(3000);
  expect(wallet.recent.map((entry) => entry.amount).sort()).toEqual([0, 0, 50]);

  const history = await get('/orders/history');
  expect(history.summary).toMatchObject({ total_count: 3, total_earnings: 50, today_earnings: 50 });
  expect(history.data.map((order) => order.rider_earning).sort()).toEqual([0, 0, 50]);
  expect(history.data.every((order) => order.delivery_fee === 50)).toBe(true);
});
