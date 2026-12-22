// Notifications, sockets and rider alerts are spied on; the rest of the socket service stays real.
jest.mock('../src/services/socket.service', () => ({
  ...jest.requireActual('../src/services/socket.service'),
  notifyUser: jest.fn(),
  notifyBusinessStaff: jest.fn(),
  emitToBusinessStaff: jest.fn(),
  refreshRider: jest.fn(),
  refreshPlatformPool: jest.fn(),
  alertRider: jest.fn(),
  alertPlatformRiders: jest.fn(),
}));

const request = require('supertest');
const { useTestDatabase } = require('./helpers/db');
const { createUser, createBusiness, UserRole } = require('./helpers/fixtures');
const app = require('../src/app');
const Product = require('../src/modules/products/product.model');
const Order = require('../src/modules/orders/order.model');
const OrderItem = require('../src/modules/orders/order-item.model');
const Rider = require('../src/modules/riders/rider.model');

useTestDatabase();

const authed = (method, path, token) =>
  request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`);

const pos = (method, path, key) => request(app)[method](`/api/pos/v1${path}`).set('X-Pos-Key', key);

/** An admin, a business with POS switched on and connected, and the key. */
async function connectedShop(name = 'Madina Super Store') {
  const admin = await createUser({ role: UserRole.ADMIN, name: 'Super Admin' });
  const business = await createBusiness({ name });
  const provider = await createUser({ role: UserRole.RESTAURANT_ADMIN, business_id: business._id });
  await authed('put', `/admin/providers/${business._id}/pos`, admin.token)
    .send({ allowed: true })
    .expect(200);
  const response = await authed('post', '/restaurantAdmin/pos-connection/connect', provider.token)
    .send()
    .expect(200);
  return { business, key: response.body.data.key };
}

const makeRider = (business, fields = {}) =>
  Rider.create({ name: 'Asif', phone_no: '03001234567', business_id: business?._id, ...fields });

/** An order of this business with one line, made directly (not through checkout). */
async function orderOf(business, status = 'preparing', fields = {}) {
  const { user } = await createUser({ name: 'Bilal' });
  const product = await Product.create({
    title: 'Daal Mash',
    description: '1 kg pack',
    type: 'grocery',
    price: 480,
    business_id: business._id,
  });
  const order = await Order.create({
    user_id: user._id,
    business_id: business._id,
    total_price: 480,
    status,
    status_history: [{ status, at: new Date() }],
    ...fields,
  });
  await OrderItem.create({ order_id: order._id, product_id: product._id, price: 480, quantity: 1 });
  return order;
}

describe('GET /api/pos/v1/riders', () => {
  it('lists the active riders of this shop only, with online and busy flags', async () => {
    const shop = await connectedShop();
    const other = await connectedShop('Other Mart');
    const asif = await makeRider(shop.business, { name: 'Asif', phone_no: '03001111111' });
    const bilal = await makeRider(shop.business, {
      name: 'Bilal',
      phone_no: '03002222222',
      is_online: false,
    });
    const busy = await makeRider(shop.business, { name: 'Kamran', phone_no: '03003333333' });
    await makeRider(shop.business, { name: 'Gone', phone_no: '03004444444', status: 'inactive' });
    await makeRider(shop.business, {
      name: 'Deleted',
      phone_no: '03005555555',
      deleted_at: new Date(),
    });
    await makeRider(other.business, { name: 'Elsewhere', phone_no: '03006666666' });
    await makeRider(null, { name: 'Platform', phone_no: '03007777777' });
    await orderOf(shop.business, 'out_for_delivery', { rider_id: busy._id });

    const response = await pos('get', '/riders', shop.key).expect(200);

    expect(response.body).toEqual({
      riders: [
        { id: String(asif._id), name: 'Asif', phone: '03001111111', is_online: true, busy: false },
        { id: String(bilal._id), name: 'Bilal', phone: '03002222222', is_online: false, busy: false },
        { id: String(busy._id), name: 'Kamran', phone: '03003333333', is_online: true, busy: true },
      ],
    });
  });

  it('needs the key', async () => {
    await request(app).get('/api/pos/v1/riders').expect(401);
  });
});

describe('PUT /api/pos/v1/orders/:id/rider', () => {
  it('gives a preparing order to a shop rider and returns the order with the rider', async () => {
    const shop = await connectedShop();
    const rider = await makeRider(shop.business);
    const order = await orderOf(shop.business);

    const response = await pos('put', `/orders/${order._id}/rider`, shop.key)
      .send({ rider_id: String(rider._id) })
      .expect(200);

    expect(response.body).toMatchObject({
      id: String(order._id),
      status: 'preparing',
      rider: { id: String(rider._id), name: 'Asif', phone: '03001234567', stage: 'accepted' },
    });
    const stored = await Order.findById(order._id).lean();
    expect(String(stored.rider_id)).toBe(String(rider._id));
    expect(stored.delivery_mode).toBe('restaurant');
  });

  it('refuses an order that is not preparing yet', async () => {
    const shop = await connectedShop();
    const rider = await makeRider(shop.business);
    const order = await orderOf(shop.business, 'confirmed');

    const response = await pos('put', `/orders/${order._id}/rider`, shop.key)
      .send({ rider_id: String(rider._id) })
      .expect(409);

    expect(response.body.error.code).toBe('RIDER_NOT_ALLOWED');
    expect(response.body.error.message).toMatch(/preparing/);
  });

  it('refuses an offline rider and a rider already on a delivery', async () => {
    const shop = await connectedShop();
    const offline = await makeRider(shop.business, { is_online: false });
    const busy = await makeRider(shop.business, { name: 'Kamran', phone_no: '03003333333' });
    await orderOf(shop.business, 'picked_up', { rider_id: busy._id });
    const order = await orderOf(shop.business);

    const first = await pos('put', `/orders/${order._id}/rider`, shop.key)
      .send({ rider_id: String(offline._id) })
      .expect(409);
    expect(first.body.error.message).toMatch(/offline/);

    const second = await pos('put', `/orders/${order._id}/rider`, shop.key)
      .send({ rider_id: String(busy._id) })
      .expect(409);
    expect(second.body.error.message).toMatch(/already on a delivery/);
    expect((await Order.findById(order._id).lean()).rider_id ?? null).toBeNull();
  });

  it("refuses another shop's rider", async () => {
    const shop = await connectedShop();
    const other = await connectedShop('Other Mart');
    const theirs = await makeRider(other.business);
    const order = await orderOf(shop.business);

    const response = await pos('put', `/orders/${order._id}/rider`, shop.key)
      .send({ rider_id: String(theirs._id) })
      .expect(409);

    expect(response.body.error.code).toBe('RIDER_NOT_ALLOWED');
  });

  it("does not reveal another shop's order", async () => {
    const shop = await connectedShop();
    const other = await connectedShop('Other Mart');
    const rider = await makeRider(shop.business);
    const theirs = await orderOf(other.business);

    const response = await pos('put', `/orders/${theirs._id}/rider`, shop.key)
      .send({ rider_id: String(rider._id) })
      .expect(404);

    expect(response.body.error.code).toBe('ORDER_NOT_FOUND');
  });

  it('validates the body and the order id', async () => {
    const shop = await connectedShop();
    const order = await orderOf(shop.business);

    await pos('put', `/orders/${order._id}/rider`, shop.key).send({ rider_id: 'nope' }).expect(400);
    await pos('put', `/orders/${order._id}/rider`, shop.key).send({}).expect(400);
    await pos('put', '/orders/bad-id/rider', shop.key)
      .send({ rider_id: String(order._id) })
      .expect(404);
  });
});

describe('PUT /api/pos/v1/orders/:id/send-to-platform', () => {
  it('hands the order to the platform riders', async () => {
    const shop = await connectedShop();
    const order = await orderOf(shop.business, 'confirmed');

    const response = await pos('put', `/orders/${order._id}/send-to-platform`, shop.key)
      .send()
      .expect(200);

    expect(response.body).toMatchObject({ id: String(order._id), rider: null });
    expect((await Order.findById(order._id).lean()).delivery_mode).toBe('platform');
  });

  it('refuses an order already out for delivery', async () => {
    const shop = await connectedShop();
    const order = await orderOf(shop.business, 'out_for_delivery');

    const response = await pos('put', `/orders/${order._id}/send-to-platform`, shop.key)
      .send()
      .expect(409);

    expect(response.body.error.code).toBe('ORDER_STATUS_NOT_ALLOWED');
  });

  it("does not reveal another shop's order", async () => {
    const shop = await connectedShop();
    const other = await connectedShop('Other Mart');
    const theirs = await orderOf(other.business);

    await pos('put', `/orders/${theirs._id}/send-to-platform`, shop.key).send().expect(404);
  });
});
