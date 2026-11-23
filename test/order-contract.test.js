const assert = require('node:assert/strict');
const test = require('node:test');

const { orderValidations } = require('../dist/app/modules/order/validation.order');
const { Order } = require('../dist/app/modules/order/model.order');

const validOrder = {
  items: [{ productId: '507f1f77bcf86cd799439011', variantId: '507f1f77bcf86cd799439012', quantity: 2 }],
  shippingAddress: {
    fullName: 'Test Customer', phone: '01700000000', address: '1 Test Road', city: 'Dhaka', district: 'Dhaka',
  },
  paymentMethod: 'cod',
};

test('order placement accepts COD and rejects other payment methods', () => {
  assert.equal(orderValidations.placeOrderValidationSchema.safeParse({ body: validOrder }).success, true);
  for (const paymentMethod of ['card', 'bkash', 'paypal', '']) {
    const result = orderValidations.placeOrderValidationSchema.safeParse({ body: { ...validOrder, paymentMethod } });
    assert.equal(result.success, false, `${paymentMethod} must be rejected`);
  }
});

test('order placement discards client supplied price and total fields', () => {
  const result = orderValidations.placeOrderValidationSchema.safeParse({
    body: { ...validOrder, totalAmount: 1, subtotal: 1, discount: 999, items: [{ ...validOrder.items[0], price: 0, totalPrice: 0 }] },
  });
  assert.equal(result.success, true);
  assert.equal(Object.hasOwn(result.data.body, 'totalAmount'), false);
  assert.equal(Object.hasOwn(result.data.body, 'subtotal'), false);
  assert.equal(Object.hasOwn(result.data.body, 'discount'), false);
  assert.equal(Object.hasOwn(result.data.body.items[0], 'price'), false);
  assert.equal(Object.hasOwn(result.data.body.items[0], 'totalPrice'), false);
});

test('order schema only permits COD and tracks immutable placed item prices', () => {
  assert.deepEqual(Order.schema.path('paymentMethod').enumValues, ['cod']);
  const itemSchema = Order.schema.path('items').schema;
  assert.ok(itemSchema.path('variant.price'));
  assert.ok(itemSchema.path('quantity'));
});
