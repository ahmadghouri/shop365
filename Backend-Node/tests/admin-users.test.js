const request = require('supertest');
const { useTestDatabase } = require('./helpers/db');
const { createUser, UserRole } = require('./helpers/fixtures');
const app = require('../src/app');
const Order = require('../src/modules/orders/order.model');

useTestDatabase();

const DAY_MS = 24 * 60 * 60 * 1000;

describe('GET /admin/users', () => {
  let token;
  const list = async (query = {}) => {
    const res = await request(app).get('/api/admin/users').query(query).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    return res.body;
  };
  const names = (body) => body.users.data.map((u) => u.name);

  beforeEach(async () => {
    ({ token } = await createUser({ role: UserRole.ADMIN, name: 'Admin' }));
    const customer = async (name, daysAgo, orders) => {
      const { user } = await createUser({ name, createdAt: new Date(Date.now() - daysAgo * DAY_MS) });
      await Order.create(Array.from({ length: orders }, () => ({ user_id: user._id, total_price: 100 })));
      return user;
    };
    await customer('Ali (home)', 0, 1);
    await customer('Bilal', 3, 0);
    await customer('Sara', 5, 3);
  });

  it('lists customers newest first with their order count and the totals', async () => {
    const body = await list();
    expect(body.users.data.map((u) => [u.name, u.orders_count])).toEqual([['Ali (home)', 1], ['Bilal', 0], ['Sara', 3]]);
    expect(body).toMatchObject({ total_users_count: 3, today_users_count: 1, users_with_orders_count: 2 });
    expect(body.users.data[0]).not.toHaveProperty('password');
  });

  it('sorts all customers, and an unknown sort is newest first', async () => {
    expect(names(await list({ sort: 'orders_desc' }))).toEqual(['Sara', 'Ali (home)', 'Bilal']);
    expect(names(await list({ sort: 'orders_asc' }))).toEqual(['Bilal', 'Ali (home)', 'Sara']);
    expect(names(await list({ sort: 'oldest' }))).toEqual(['Sara', 'Bilal', 'Ali (home)']);
    expect(names(await list({ sort: 'constructor' }))).toEqual(['Ali (home)', 'Bilal', 'Sara']);
  });

  it('searches by name or phone, taking the text literally', async () => {
    const body = await list({ search: '(HOME' });
    expect(names(body)).toEqual(['Ali (home)']);
    expect(body.users.total).toBe(1);
    expect(body.total_users_count).toBe(3);
    const phone = body.users.data[0].phone_no;
    expect(names(await list({ search: phone }))).toEqual(['Ali (home)']);
    expect(names(await list({ search: '.*' }))).toEqual([]);
  });

  it('pages 20 at a time across the whole sorted list', async () => {
    await Promise.all(Array.from({ length: 19 }, (_, i) => createUser({ name: `Extra ${i}` })));
    const first = await list({ sort: 'orders_desc' });
    const second = await list({ sort: 'orders_desc', page: 2 });
    expect(first.users.data).toHaveLength(20);
    expect(first.users.last_page).toBe(2);
    expect(second.users.data).toHaveLength(2);
    expect(new Set([...first.users.data, ...second.users.data].map((u) => u.id)).size).toBe(22);
  });
});
