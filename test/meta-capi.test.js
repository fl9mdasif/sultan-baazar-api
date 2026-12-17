const assert = require('node:assert/strict');
const test = require('node:test');
const { createHash } = require('node:crypto');

const { normalizeBdPhone, buildPurchasePayload, sendPurchaseEvent } = require('../dist/app/utils/metaCapi');

const sha = (v) => createHash('sha256').update(v).digest('hex');

test('phone numbers normalize to 880 format without plus or leading zero', () => {
  for (const raw of ['01712345678', '+8801712345678', '8801712345678', '017-1234 5678', '008801712345678']) {
    assert.equal(normalizeBdPhone(raw), '8801712345678', raw);
  }
  assert.equal(normalizeBdPhone('12345'), undefined);
  assert.equal(normalizeBdPhone(undefined), undefined);
});

test('purchase payload hashes PII, keeps raw browser ids and uses the order id as event_id', () => {
  const payload = buildPurchasePayload({
    eventId: 'order123', value: 1250, contentIds: ['p1', 'p2'], numItems: 3,
    phone: '01712345678', email: ' Buyer@Example.com ', fullName: 'Asif Ahmed',
    clientIp: '1.2.3.4', userAgent: 'UA', fbp: 'fb.1.1.2', fbc: 'fb.1.1.abc', eventSourceUrl: 'https://sultanbaazar.com/checkout',
  });
  const event = payload.data[0];
  assert.equal(event.event_name, 'Purchase');
  assert.equal(event.event_id, 'order123');
  assert.equal(event.action_source, 'website');
  assert.deepEqual(event.user_data.ph, [sha('8801712345678')]);
  assert.deepEqual(event.user_data.em, [sha('buyer@example.com')]);
  assert.deepEqual(event.user_data.fn, [sha('asif')]);
  assert.equal(event.user_data.fbp, 'fb.1.1.2');
  assert.equal(event.user_data.client_ip_address, '1.2.3.4');
  assert.deepEqual(event.custom_data, { value: 1250, currency: 'BDT', content_ids: ['p1', 'p2'], content_type: 'product', num_items: 3 });
});

test('guest placeholder emails are never sent', () => {
  const payload = buildPurchasePayload({ eventId: 'o', value: 1, contentIds: [], numItems: 1, email: 'guest_1@guest.invalid' });
  assert.equal(payload.data[0].user_data.em, undefined);
});

test('sendPurchaseEvent never throws, even without credentials', async () => {
  await assert.doesNotReject(sendPurchaseEvent({ eventId: 'o', value: 1, contentIds: [], numItems: 1 }));
});
