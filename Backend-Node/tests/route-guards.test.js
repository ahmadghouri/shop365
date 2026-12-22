const request = require('supertest');
const { useTestDatabase } = require('./helpers/db');
const { createUser, createBusiness, UserRole } = require('./helpers/fixtures');
const app = require('../src/app');
const Product = require('../src/modules/products/product.model');

useTestDatabase();

const call = (method, path, token) => {
  const req = request(app)[method](`/api${path}`);
  return token ? req.set('Authorization', `Bearer ${token}`) : req;
};

const productOf = (business, title = 'Daal Mash') =>
  Product.create({
    title,
    description: '1 kg',
    type: 'grocery',
    price: 480,
    business_id: business._id,
  });

describe('routes that now need a signed-in user', () => {
  it.each([
    ['put', '/update/6750a1b2c3d4e5f6a7b8c9d0'],
    ['put', '/update/6750a1b2c3d4e5f6a7b8c9d0/avatar'],
    ['delete', '/users/cleanup'],
    ['post', '/business'],
    ['put', '/business/6750a1b2c3d4e5f6a7b8c9d0'],
    ['delete', '/business/6750a1b2c3d4e5f6a7b8c9d0'],
    ['post', '/products'],
    ['put', '/products/6750a1b2c3d4e5f6a7b8c9d0'],
    ['delete', '/products/6750a1b2c3d4e5f6a7b8c9d0'],
    ['post', '/product/6750a1b2c3d4e5f6a7b8c9d0/status'],
    ['post', '/update-grocery-business-id'],
    ['delete', '/delete-products/6750a1b2c3d4e5f6a7b8c9d0'],
    ['post', '/import-grocery-products'],
    ['post', '/vouchers'],
    ['get', '/vouchers'],
    ['delete', '/vouchers/6750a1b2c3d4e5f6a7b8c9d0'],
    ['post', '/towns'],
    ['put', '/towns/6750a1b2c3d4e5f6a7b8c9d0'],
    ['delete', '/towns/6750a1b2c3d4e5f6a7b8c9d0'],
    ['post', '/header-images'],
    ['put', '/header-images/6750a1b2c3d4e5f6a7b8c9d0'],
    ['delete', '/header-images/6750a1b2c3d4e5f6a7b8c9d0'],
    ['post', '/header-images/reorder'],
    ['get', '/complaints'],
    ['put', '/complaints/6750a1b2c3d4e5f6a7b8c9d0'],
    ['delete', '/complaints/6750a1b2c3d4e5f6a7b8c9d0'],
    ['delete', '/reviews/6750a1b2c3d4e5f6a7b8c9d0'],
    ['put', '/update/household'],
    ['post', '/upload/image'],
    ['post', '/upload/images'],
    ['get', '/internship-applications'],
  ])('%s %s answers 401 without a token', async (method, path) => {
    await call(method, path).expect(401);
  });

  it.each([
    ['delete', '/users/cleanup'],
    ['post', '/business'],
    ['post', '/vouchers'],
    ['post', '/towns'],
    ['post', '/header-images'],
    ['get', '/complaints'],
    ['delete', '/reviews/6750a1b2c3d4e5f6a7b8c9d0'],
    ['get', '/internship-applications'],
    ['post', '/import-grocery-products'],
  ])('%s %s is closed to a provider (admin only)', async (method, path) => {
    const { token } = await createUser({ role: UserRole.RESTAURANT_ADMIN });

    await call(method, path, token).expect(401);
  });
});

describe('PUT /update/:id', () => {
  it('lets users change only their own account', async () => {
    const me = await createUser();
    const other = await createUser();

    await call('put', `/update/${other.user._id}`, me.token).send({ name: 'Hacked' }).expect(403);
    await call('put', `/update/${me.user._id}`, me.token).send({ name: 'Bilal' }).expect(200);
  });

  it('lets an admin change another account', async () => {
    const admin = await createUser({ role: UserRole.ADMIN });
    const other = await createUser();

    await call('put', `/update/${other.user._id}`, admin.token).send({ name: 'Fixed' }).expect(200);
  });
});

describe('product writes', () => {
  async function providers() {
    const mine = await createBusiness({ name: 'My Shop' });
    const sub = await createBusiness({ name: 'My Branch', parent_id: mine._id });
    const other = await createBusiness({ name: 'Other Shop' });
    const provider = await createUser({ role: UserRole.RESTAURANT_ADMIN, business_id: mine._id });
    return { mine, sub, other, provider };
  }

  it('lets a provider change products of its own business and its sub-businesses', async () => {
    const { mine, sub, provider } = await providers();
    const own = await productOf(mine);
    const branch = await productOf(sub);

    await call('put', `/products/${own._id}`, provider.token).send({ price: 500 }).expect(200);
    await call('put', `/products/${branch._id}`, provider.token).send({ price: 510 }).expect(200);
    await call('post', `/product/${own._id}/status`, provider.token)
      .send({ status: false })
      .expect(200);
    await call('delete', `/products/${branch._id}`, provider.token).expect(200);
  });

  it("refuses another business's products", async () => {
    const { other, provider } = await providers();
    const theirs = await productOf(other);

    await call('put', `/products/${theirs._id}`, provider.token).send({ price: 1 }).expect(403);
    await call('post', `/product/${theirs._id}/status`, provider.token)
      .send({ status: false })
      .expect(403);
    await call('delete', `/products/${theirs._id}`, provider.token).expect(403);
    expect((await Product.findById(theirs._id).lean()).price).toBe(480);
  });

  it('creates products only in a business the provider owns', async () => {
    const { provider } = await providers();
    const body = { title: 'Tea', description: '250 g', type: 'grocery', price: 300 };

    await call('post', '/products', provider.token)
      .send({ ...body, business: 'My Branch' })
      .expect(200);
    await call('post', '/products', provider.token)
      .send({ ...body, business: 'Other Shop' })
      .expect(403);
  });

  it('keeps product writes closed to customers', async () => {
    const { mine } = await providers();
    const own = await productOf(mine);
    const customer = await createUser();

    await call('put', `/products/${own._id}`, customer.token).send({ price: 1 }).expect(401);
  });

  it('lets an admin change any product', async () => {
    const { other } = await providers();
    const theirs = await productOf(other);
    const admin = await createUser({ role: UserRole.ADMIN });

    await call('put', `/products/${theirs._id}`, admin.token).send({ price: 450 }).expect(200);
  });
});
