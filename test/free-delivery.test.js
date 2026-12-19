const assert = require('node:assert/strict');
const test = require('node:test');
const { DeliveryZone } = require('../dist/app/modules/delivery-zone/model.delivery-zone');
const { getShippingRuleForDistrict } = require('../dist/app/modules/delivery-zone/service.delivery-zone');

const withZones = async (zones, run) => {
  const originalCount = DeliveryZone.countDocuments;
  const originalFindOne = DeliveryZone.findOne;
  DeliveryZone.countDocuments = () => ({ session: async () => zones.length });
  DeliveryZone.findOne = (filter) => {
    const wanted = String(filter.districts).replace(/^\/\^|\$\/i$/g, '').toLowerCase();
    const zone = zones.find((z) => z.districts.some((d) => d.toLowerCase() === wanted));
    return Promise.resolve(zone ?? null);
  };
  try {
    return await run();
  } finally {
    DeliveryZone.countDocuments = originalCount;
    DeliveryZone.findOne = originalFindOne;
  }
};

const dhaka = { _id: 'z1', name: 'Dhaka', districts: ['Dhaka'], shippingCharge: 70, freeShippingThreshold: 2000 };

test('charge applies when not every item is free-delivery', async () => {
  await withZones([dhaka], async () => {
    const rule = await getShippingRuleForDistrict('Dhaka', 500, undefined, false);
    assert.equal(rule.shippingCharge, 70);
  });
});

test('charge is waived when every item is a free-delivery product', async () => {
  await withZones([dhaka], async () => {
    const rule = await getShippingRuleForDistrict('Dhaka', 500, undefined, true);
    assert.equal(rule.shippingCharge, 0);
    assert.equal(rule.deliveryZone.shippingCharge, 70);
  });
});

test('the free-shipping threshold still waives the charge', async () => {
  await withZones([dhaka], async () => {
    const rule = await getShippingRuleForDistrict('Dhaka', 2500, undefined, false);
    assert.equal(rule.shippingCharge, 0);
  });
});

test('free-delivery products do not bypass an unsupported district', async () => {
  await withZones([dhaka], async () => {
    await assert.rejects(() => getShippingRuleForDistrict('Sylhet', 500, undefined, true), /not available/i);
  });
});
