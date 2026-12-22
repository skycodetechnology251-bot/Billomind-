/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { code128, code128Values, ean13, eanCheckDigit, isEan13, productBarcode } from '../barcode';

test('EAN-13 check digit and pattern', () => {
  assert.equal(eanCheckDigit('590123412345'), 7);
  assert.equal(eanCheckDigit('890123456789'), 0);
  assert.ok(isEan13('5901234123457'));
  assert.ok(!isEan13('5901234123458'));
  const m = ean13('5901234123457');
  assert.equal(m.length, 95);
  assert.ok(m.startsWith('101') && m.endsWith('101'));
  assert.equal(m.slice(45, 50), '01010');
  // first digit 5 → parity LGGLLG; digit 9 in L = 0001011
  assert.equal(m.slice(3, 10), '0001011');
});

test('Code 128 values and checksum', () => {
  // "PJJ123C": start B, P J J 1 2 3 C, check (104 + Σ value×position) mod 103 = 55, stop
  assert.deepEqual(code128Values('PJJ123C'), [104, 48, 42, 42, 17, 18, 19, 35, 55, 106]);
  // An even run of digits uses subset C.
  assert.deepEqual(code128Values('123456'), [105, 12, 34, 56, (105 + 12 + 34 * 2 + 56 * 3) % 103, 106]);
  // Letters then 4+ digits: switch to C.
  const v = code128Values('SKU-12345');
  assert.equal(v[0], 104);
  assert.ok(v.includes(99));
  const bars = code128('SKU-12345');
  assert.match(bars, /^[01]+$/);
  assert.ok(bars.endsWith('1100011101011'));   // stop pattern 2331112 → 11 000 111 0 1 0 11
});

test('product barcode picks EAN-13, else Code 128 of barcode or SKU', () => {
  assert.equal(productBarcode({ barcode: '2000045940543', sku: 'X' }).kind, eanCheckDigit('200004594054') === 3 ? 'ean13' : 'code128');
  assert.equal(productBarcode({ barcode: null, sku: 'KURTI-01' }).kind, 'code128');
  assert.equal(productBarcode({ barcode: null, sku: 'KURTI-01' }).text, 'KURTI-01');
});

test('receipt-printer labels use the printer barcode command, one cut per copy', async () => {
  const { labels } = await import('../escpos');
  const bytes = Array.from(labels({ name: 'Linen Shirt White', price: 89900, mrp: 99900, sku: 'LIN-1' }, { kind: 'ean13', text: '2000045940543' }, 3, 32,
    { price: true, mrp: true, shop: 'Kovai Fashions' }).toBytes());
  const text = String.fromCharCode(...bytes);
  const gsK = bytes.reduce((n, b, i) => n + (b === 0x1d && bytes[i + 1] === 0x6b && bytes[i + 2] === 67 ? 1 : 0), 0);
  const cuts = bytes.reduce((n, b, i) => n + (b === 0x1d && bytes[i + 1] === 0x56 ? 1 : 0), 0);
  assert.equal(gsK, 3);
  assert.equal(cuts, 3);
  assert.ok(text.includes('2000045940543'));
  assert.ok(text.includes('Rs.899.00') && text.includes('MRP Rs.999.00'));
  const c128 = Array.from(labels({ name: 'X', price: 100, mrp: null, sku: 'KURTI-01' }, { kind: 'code128', text: 'KURTI-01' }, 1).toBytes());
  const at = c128.findIndex((b, i) => b === 0x1d && c128[i + 1] === 0x6b);
  assert.deepEqual(c128.slice(at, at + 6), [0x1d, 0x6b, 73, 10, 0x7b, 0x42]);   // {B + 8 characters
});

test('product form kind follows the business types', async () => {
  const { kindsFor, KINDS } = await import('../productKinds');
  assert.deepEqual(kindsFor(['garments', 'ecommerce']), ['garments']);
  assert.deepEqual(kindsFor(['retail', 'garments', 'ecommerce']), ['garments', 'retail']);
  assert.deepEqual(kindsFor(['cafe']), ['cafe']);
  assert.deepEqual(kindsFor(['it_services']), ['services']);
  assert.deepEqual(kindsFor([]), ['retail']);
  assert.equal(KINDS.cafe.trackStock, false);
  assert.ok(KINDS.grocery.units.includes('kg'));
});

test('label sheets: 1 to 5 across, rows fill the paper', async () => {
  const { labelGrid, labelHtml } = await import('../labelHtml');
  const a4 = [1, 2, 3, 4, 5].map((c) => labelGrid('a4', c));
  assert.deepEqual(a4.map((g) => g.cols), [1, 2, 3, 4, 5]);
  for (const g of a4) {
    assert.ok(g.cols * g.w + (g.cols - 1) * 2 <= 210 - 16 + 0.01);      // fits across
    assert.ok(g.rows * g.h + (g.rows - 1) * 2 <= 297 - 16 + 0.01);      // fits down
  }
  assert.equal(labelGrid('a4', 3).perPage, 3 * labelGrid('a4', 3).rows);
  assert.equal(labelGrid('roll', 4).perPage, 1);
  assert.equal(labelGrid('a4', 9).cols, 5);
  const html = labelHtml({ name: 'A & B', price: 100, mrp: null, sku: 'X' }, { modules: '101', text: 'X' }, 7, 'a5', 2, { price: true, mrp: true, shop: null });
  assert.ok(html.includes('size: 148mm 210mm'));
  assert.ok(html.includes('repeat(2,'));
  assert.equal(html.split('class="l"').length - 1, 7);
  assert.ok(html.includes('A &amp; B'));
});
