const request = require('supertest');
const { useTestDatabase } = require('./helpers/db');
const { createUser, createBusiness } = require('./helpers/fixtures');
const app = require('../src/app');
const Cart = require('../src/modules/cart/cart.model');
const Product = require('../src/modules/products/product.model');

useTestDatabase();

async function customerWithProduct() {
  const business = await createBusiness();
  const product = await Product.create({
    title: 'Daal Mash',
    description: '1 kg pack',
    type: 'grocery',
    price: 480,
    business_id: business._id,
  });
  const { user, token } = await createUser();
  return { user, token, product };
}

const add = (token, body) =>
  request(app).post('/api/cart').set('Authorization', `Bearer ${token}`).send(body);

const update = (token, id, body) =>
  request(app).patch(`/api/cart/update/${id}`).set('Authorization', `Bearer ${token}`).send(body);

describe('cart quantities', () => {
  it('adds 1 by default, and whole numbers up to 999', async () => {
    const { token, product } = await customerWithProduct();

    await add(token, { product_id: product._id }).expect(200);
    await add(token, { product_id: product._id, quantity: '3' }).expect(200);

    expect((await Cart.findOne().lean()).quantity).toBe(4);
  });

  it.each([0, -2, 1.5, 1000, 'abc', true])('refuses to add %p', async (quantity) => {
    const { token, product } = await customerWithProduct();

    const response = await add(token, { product_id: product._id, quantity }).expect(422);

    expect(response.body.message).toBe('Quantity must be a whole number from 1 to 999');
    expect(await Cart.countDocuments()).toBe(0);
  });

  it('refuses to grow one line past 999', async () => {
    const { token, product } = await customerWithProduct();
    await add(token, { product_id: product._id, quantity: 998 }).expect(200);

    await add(token, { product_id: product._id, quantity: 2 }).expect(422);

    expect((await Cart.findOne().lean()).quantity).toBe(998);
  });

  it.each([0, -1, 2.5, 1000, undefined])('refuses to set %p', async (quantity) => {
    const { token, product } = await customerWithProduct();
    await add(token, { product_id: product._id, quantity: 2 }).expect(200);
    const line = await Cart.findOne().lean();

    await update(token, line._id, { quantity }).expect(422);

    expect((await Cart.findOne().lean()).quantity).toBe(2);
  });

  it('sets a valid quantity', async () => {
    const { token, product } = await customerWithProduct();
    await add(token, { product_id: product._id }).expect(200);
    const line = await Cart.findOne().lean();

    await update(token, line._id, { quantity: 7 }).expect(200);

    expect((await Cart.findOne().lean()).quantity).toBe(7);
  });

  it('will not place an order from a cart saved with a bad quantity', async () => {
    const { user, token, product } = await customerWithProduct();
    await Cart.collection.insertOne({ user_id: user._id, product_id: product._id, quantity: -3 });

    const response = await request(app)
      .post('/api/order')
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(422);

    expect(response.body.message).toBe(
      'The quantity of Daal Mash must be a whole number from 1 to 999'
    );
  });
});
