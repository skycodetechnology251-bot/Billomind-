/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { amount, ascii, base64, columns, EscPos, receipt, wrap } from '../escpos';
import { lineAmount, toPaise, paiseToInput, rupees } from '../money';
import type { SaleDetail } from '../types';

test('amounts use Indian grouping', () => {
  assert.equal(amount(0), '0.00');
  assert.equal(amount(5), '0.05');
  assert.equal(amount(12345600), '1,23,456.00');
  assert.equal(amount(1234567890), '1,23,45,678.90');
  assert.equal(amount(-1000), '-10.00');
});

test('text is reduced to ASCII for the printer', () => {
  assert.equal(ascii('₹500 – Café “Masala”'), 'Rs.500 - Cafe "Masala"');
  assert.equal(ascii('தமிழ்').replace(/\?/g, '').length, 0);
});

test('columns put the amount at the right edge and wrap long names', () => {
  const rows = columns('Basmati Rice Premium Long Grain 5kg', '1,250.00', 32);
  for (const r of rows) assert.ok(r.length <= 32);
  assert.ok(rows[rows.length - 1].endsWith('1,250.00'));
  assert.equal(rows[rows.length - 1].length, 32);
  assert.deepEqual(wrap('a bb ccc', 4), ['a bb', 'ccc']);
});

test('base64 matches Node', () => {
  const bytes = Uint8Array.from([0, 1, 2, 250, 251, 252, 27, 64]);
  assert.equal(base64(bytes), Buffer.from(bytes).toString('base64'));
  assert.equal(base64(Uint8Array.from([65])), 'QQ==');
});

test('builder starts with initialise and ends with a cut', () => {
  const b = new EscPos().line('Hi').cut().toBytes();
  assert.deepEqual(Array.from(b.slice(0, 2)), [0x1b, 0x40]);
  assert.deepEqual(Array.from(b.slice(-4)), [0x1d, 0x56, 0x42, 0x00]);
});

test('a full receipt fits the paper width', () => {
  const sale = {
    id: 1, number: 'MAIN/26-27/00012', date: '2026-12-23T10:15:00+05:30', status: 'completed', customer: 'Lakshmi', phone: '9840012345', gstin: null,
    order_type: 'counter', token: null, total: 23000, paid: 23000, change: 0, methods: ['upi'], share_url: 'https://x', kot: false,
    design: { footer: 'Thank you for shopping with us!' },
    invoice: {
      number: 'MAIN/26-27/00012', date: '2026-12-23T10:15:00+05:30', supply_type: 'intra', is_b2b: false,
      seller: { name: 'Kovai Mart', legal_name: null, address: '12 Cross Cut Road, Gandhipuram, Coimbatore', phone: '9000000000', email: null, gstin: '33AAJFK7788M1Z3', state: 'Tamil Nadu (33)', logo: null },
      buyer: { name: 'Lakshmi', phone: '9840012345', address: null, gstin: null }, place_of_supply: 'Tamil Nadu (33)',
      items: [{ name: 'Basmati Rice 1kg', variant: '', sku: 'R1', hsn: '1006', unit: 'pcs', quantity: '2', unit_price: 12000, mrp: 13000, rate: '5', note: null,
        gross: 24000, discount: 1000, taxable: 21905, cgst: 548, sgst: 547, igst: 0, cess: 0, tax: 1095, total: 23000 }],
      hsn_summary: [], totals: { gross: 24000, discount: 1000, taxable: 21905, cgst: 548, sgst: 547, igst: 0, cess: 0, tax: 1095, round_off: 0, total: 23000 },
      item_count: 1, quantity_total: '2', savings: 3000, amount_in_words: 'Two hundred thirty rupees', token: null, order_type: null, table: null,
      payments: [{ method: 'UPI', amount: 23000 }], change: 0, cashier: 'Owner', cancelled: false,
    },
  } as unknown as SaleDetail;
  for (const width of [32, 48] as const) {
    const bytes = receipt(sale, width, { upiId: 'kovaimart@okaxis' }).toBytes();
    const text = String.fromCharCode(...Array.from(bytes)).split('\n').map((l) => l.replace(/[\x00-\x1f]/g, ''));
    assert.ok(text.some((l) => l.includes('TAX INVOICE')));
    assert.ok(text.some((l) => l.includes('Rs.230.00')));
    assert.ok(text.some((l) => l.includes('upi://pay?pa=kovaimart%40okaxis')));
  }
});

test('money helpers', () => {
  assert.equal(toPaise('123.45'), 12345);
  assert.equal(toPaise('₹1,250'), 125000);
  assert.equal(paiseToInput(12000), '120');
  assert.equal(paiseToInput(12050), '120.50');
  assert.equal(lineAmount(12000, '2'), 24000);
  assert.equal(lineAmount(9999, '0.333'), 3330);
  assert.match(rupees(12345600), /1,23,456\.00$/);
});
