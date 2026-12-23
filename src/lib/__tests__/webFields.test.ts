import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { WebsiteCategory } from '../types';
import { appendForm, attributesPayload, effectiveCategory, formValues, missingRequired, variantsFor } from '../webFields';

const ELEC: WebsiteCategory = { id: 20, name: 'Electronics', parent_id: null, category_id: 3, variant_options: 'color', fields: [
  { key: 'warranty', label: 'Warranty', type: 'number', options: [], unit: 'months', required: true },
  { key: 'power', label: 'Power source', type: 'select', options: ['Battery', 'USB'], unit: null, required: true },
  { key: 'waterproof', label: 'Waterproof', type: 'yesno', options: [], unit: null, required: false },
] };
const SHIRTS: WebsiteCategory = { id: 30, name: 'Shirts', parent_id: null, variant_options: 'size', fields: [] };

test('category: chosen, then shop category, then current, then default', () => {
  assert.equal(effectiveCategory([ELEC, SHIRTS], 30, 3, 20, 20)?.id, 30);
  assert.equal(effectiveCategory([ELEC, SHIRTS], null, 3, 30, 30)?.id, 20);
  assert.equal(effectiveCategory([ELEC, SHIRTS], null, 9, 30, 20)?.id, 30);
  assert.equal(effectiveCategory([ELEC, SHIRTS], null, null, null, 20)?.id, 20);
  assert.equal(effectiveCategory([ELEC], null, null, null, null), null);
});

test('sizes and colours follow the category only when publishing', () => {
  assert.deepEqual(variantsFor(ELEC, true), { size: false, colour: true });
  assert.deepEqual(variantsFor(SHIRTS, true), { size: true, colour: false });
  assert.deepEqual(variantsFor(SHIRTS, false), { size: true, colour: true });
  assert.deepEqual(variantsFor(null, true), { size: true, colour: true });
});

test('required fields, payload and saved values', () => {
  assert.deepEqual(missingRequired(ELEC.fields!, { warranty: '12', power: ' ' }), ['Power source']);
  assert.deepEqual(attributesPayload(ELEC.fields!, { warranty: ' 12 ', power: 'USB', waterproof: true, other: 'x' }), { warranty: '12', power: 'USB', waterproof: '1' });
  assert.deepEqual(attributesPayload(ELEC.fields!, {}), { waterproof: '0' });
  assert.deepEqual(formValues({ warranty: 12, waterproof: false }), { warranty: '12', waterproof: false });
});

test('form data keys like the web form', () => {
  const got: [string, string][] = [];
  const fd = { append: (k: string, v: string) => { got.push([k, v]); } };
  appendForm(fd, 'sizes', ['S', 'M']);
  appendForm(fd, 'attributes', { power: 'USB' });
  appendForm(fd, 'bulk_prices', [{ min_qty: '10', price: '99' }]);
  assert.deepEqual(got, [['sizes[]', 'S'], ['sizes[]', 'M'], ['attributes[power]', 'USB'], ['bulk_prices[0][min_qty]', '10'], ['bulk_prices[0][price]', '99']]);
});
