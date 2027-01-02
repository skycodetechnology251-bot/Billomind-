/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { allowsSize, priceLabel, qtyLabel, sizeError, unitError } from '../categoryRules';
import type { CategoryRules } from '../types';

const oil: CategoryRules = {
  category: 'Engine Oil & Fluids', units: [{ key: 'L', name: 'Litres (L)' }, { key: 'pcs', name: 'Pieces' }, { key: 'sets', name: 'Sets' }], default_unit: 'L',
  sizes: { types: [{ key: 'volume', name: 'Volume (ml, L)', pattern: '[0-9]+(?:\\.[0-9]+)? ?(?:ml|L|ltr)', preset: ['100 ml', '250 ml', '500 ml', '1 L', '5 L'] }], extra: [] },
  suggestions: ['100 ml', '250 ml', '500 ml', '1 L', '5 L'], variant_options: 'size', fields: [], size_chart: null, managed: true, source: 'website',
};
const mens: CategoryRules = { ...oil, category: "Men's Clothing", units: [{ key: 'pcs', name: 'Pieces' }, { key: 'sets', name: 'Sets' }], default_unit: 'pcs',
  sizes: { types: [{ key: 'clothing', name: 'Clothing XS–3XL', pattern: 'XS|S|M|L|XL|XXL|2XL|XXXL|3XL', preset: ['XS', 'S', 'M'] }], extra: ['4XL'] }, suggestions: ['XS', 'S', 'M', '4XL'] };

test('XL is refused for engine oil; 500 ml and 1 l are accepted', () => {
  assert.equal(sizeError(oil, 'XL'), 'Size "XL" cannot be used for Engine Oil & Fluids. Allowed: Volume (ml, L), e.g. 100 ml.');
  assert.ok(allowsSize(oil, '500 ml'));
  assert.ok(allowsSize(oil, '1 l'));
  assert.ok(!allowsSize(oil, 'XXL 1 L'));
});

test('extra sizes and unreadable patterns', () => {
  assert.ok(allowsSize(mens, '4xl'));
  assert.ok(!allowsSize(mens, '5XL'));
  assert.ok(allowsSize({ ...mens, sizes: { types: [{ key: 'x', name: 'Broken', pattern: '(', preset: [] }], extra: [] } }, 'anything'));
});

test('kg is refused for clothing', () => {
  assert.equal(unitError(mens, 'kg', { kg: 'Kilograms (kg)' }), "Kilograms (kg) cannot be used for Men's Clothing. Choose one of: Pieces, Sets.");
  assert.equal(unitError(mens, 'pcs'), null);
});

test('price and quantity labels follow the unit', () => {
  assert.equal(priceLabel('kg', false), 'Price per kg');
  assert.equal(priceLabel('pairs', false), 'Price per pair');
  assert.equal(priceLabel('pcs', false), 'Price');
  assert.equal(priceLabel('ml', true), 'Price');
  assert.equal(qtyLabel('2', 'kg'), '2 kg');
  assert.equal(qtyLabel('3', 'pairs'), '3 pairs');
  assert.equal(qtyLabel('1', 'pcs'), '1 pc');
  assert.equal(qtyLabel('2', 'L', '1 L'), '2 × 1 L');
});

test('each kind of product lists only its own trade\'s categories', async () => {
  const { categoriesFor, kindOf } = await import('../productKinds');
  const cats = [
    { id: 1, standard: 'Groceries & Food' }, { id: 2, standard: 'Automotive & Industrial' }, { id: 3, standard: 'Fashion & Apparel' },
    { id: 4, standard: null }, { id: 5, standard: 'Electronics & Technology' },
  ];
  assert.deepEqual(categoriesFor('grocery', ['grocery', 'hardware'], cats, null).map((c) => c.id), [1, 4]);
  assert.deepEqual(categoriesFor('hardware', ['grocery', 'hardware'], cats, null).map((c) => c.id), [2, 4, 5]);
  // A general product form leaves out the garment trade when the shop also has a garment form.
  assert.deepEqual(categoriesFor('retail', ['garments', 'retail'], cats, null).map((c) => c.id), [1, 2, 4, 5]);
  assert.deepEqual(categoriesFor('cafe', ['cafe'], cats, null).map((c) => c.id), [4]);
  // Editing keeps the item's own category even if it is another trade's; the kind follows the category.
  assert.deepEqual(categoriesFor('grocery', ['grocery', 'hardware'], cats, 2).map((c) => c.id), [1, 2, 4]);
  assert.equal(kindOf({ size: null, color: null, unit: 'pcs', track_stock: true, category_standard: 'Automotive & Industrial' }, ['grocery', 'hardware']), 'hardware');
});
