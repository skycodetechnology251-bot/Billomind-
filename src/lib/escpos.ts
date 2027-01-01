/**
 * ESC/POS receipt builder for 58 mm (32 characters) and 80 mm (48 characters) Bluetooth printers.
 * Printers use a plain code page, so text is reduced to ASCII ("₹" becomes "Rs.").
 */
import { qtyLabel } from './categoryRules';
import { upiLink } from './qr';
import type { Invoice, SaleDetail } from './types';

const ESC = 0x1b;
const GS = 0x1d;

export class EscPos {
  private bytes: number[] = [];

  constructor() {
    this.raw(ESC, 0x40); // initialise
  }

  raw(...b: number[]): this {
    this.bytes.push(...b);
    return this;
  }

  text(s: string): this {
    for (const ch of ascii(s)) this.bytes.push(ch.charCodeAt(0) & 0x7f);
    return this;
  }

  line(s = ''): this {
    return this.text(s).raw(0x0a);
  }

  align(a: 'left' | 'center' | 'right'): this {
    return this.raw(ESC, 0x61, a === 'left' ? 0 : a === 'center' ? 1 : 2);
  }

  bold(on: boolean): this {
    return this.raw(ESC, 0x45, on ? 1 : 0);
  }

  /** Double width and height. */
  big(on: boolean): this {
    return this.raw(GS, 0x21, on ? 0x11 : 0x00);
  }

  feed(n = 1): this {
    return this.raw(ESC, 0x64, Math.max(0, Math.min(n, 10)));
  }

  /** Partial cut (printers without a cutter ignore it). */
  cut(): this {
    return this.feed(3).raw(GS, 0x56, 0x42, 0x00);
  }

  /** QR code (model 2), e.g. a UPI payment link. */
  qr(data: string, size = 6): this {
    const d = Array.from(ascii(data)).map((c) => c.charCodeAt(0));
    const len = d.length + 3;
    return this
      .raw(GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00)
      .raw(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, Math.max(1, Math.min(size, 16)))
      .raw(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31)
      .raw(GS, 0x28, 0x6b, len & 0xff, (len >> 8) & 0xff, 0x31, 0x50, 0x30, ...d)
      .raw(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30);
  }

  /**
   * Barcode printed by the printer itself (GS k): EAN-13, or Code 128 for any text.
   * dots: printable width (384 for 58 mm, 576 for 80 mm) to pick a bar width that fits.
   */
  barcode(kind: 'ean13' | 'code128', text: string, dots = 384, height = 80): this {
    const t = Array.from(ascii(text)).map((c) => c.charCodeAt(0));
    const modules = kind === 'ean13' ? 95 : 11 * (t.length + 3) + 2;
    const w = Math.max(1, Math.min(3, Math.floor((dots - 20) / modules)));
    this.raw(GS, 0x68, Math.max(30, Math.min(height, 200))) // height
      .raw(GS, 0x77, w)                                     // bar width
      .raw(GS, 0x48, 0x02)                                   // digits below
      .raw(GS, 0x66, 0x00);                                  // font A
    if (kind === 'ean13') return this.raw(GS, 0x6b, 67, 13, ...t.slice(0, 13));
    const data = [0x7b, 0x42, ...t];                         // "{B" = code set B
    return this.raw(GS, 0x6b, 73, data.length, ...data);
  }

  toBytes(): Uint8Array {
    return Uint8Array.from(this.bytes);
  }

  toBase64(): string {
    return base64(this.toBytes());
  }
}

/** Plain ASCII for the printer's code page. */
export function ascii(s: string): string {
  return (s ?? '')
    .replace(/₹/g, 'Rs.')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/×/g, 'x')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e\n]/g, '?');
}

/** Text left, amount right, on one line of `width` characters (left text wraps). */
export function columns(left: string, right: string, width: number): string[] {
  const l = ascii(left);
  const r = ascii(right);
  const room = Math.max(1, width - r.length - 1);
  const parts = wrap(l, room);
  const last = parts.pop() ?? '';
  return [...parts, last + ' '.repeat(Math.max(1, width - last.length - r.length)) + r];
}

export function wrap(s: string, width: number): string[] {
  const out: string[] = [];
  for (const para of ascii(s).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      if (word.length > width) {
        if (line) { out.push(line); line = ''; }
        for (let i = 0; i < word.length; i += width) out.push(word.slice(i, i + width));
        line = out.pop() ?? '';
        continue;
      }
      if ((line ? line.length + 1 : 0) + word.length > width) { out.push(line); line = word; } else line = line ? line + ' ' + word : word;
    }
    out.push(line);
  }
  return out;
}

/** 12345600 paise → "1,23,456.00" (Indian grouping). */
export function amount(paise: number): string {
  const neg = paise < 0;
  const v = Math.abs(Math.round(paise));
  let r = String(Math.floor(v / 100));
  if (r.length > 3) r = r.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',') + ',' + r.slice(-3);
  return (neg ? '-' : '') + r + '.' + String(v % 100).padStart(2, '0');
}

/** The bill as a receipt. width: 32 (58 mm) or 48 (80 mm). */
export function receipt(sale: SaleDetail, width: 32 | 48 = 32, opts: { upiId?: string | null; copy?: string } = {}): EscPos {
  const inv: Invoice = sale.invoice;
  const p = new EscPos();
  const rule = '-'.repeat(width);
  p.align('center').bold(true).big(true);
  for (const l of wrap(inv.seller.name, Math.floor(width / 2))) p.line(l);
  p.big(false).bold(false);
  if (inv.seller.address) wrap(inv.seller.address, width).forEach((l) => p.line(l));
  if (inv.seller.phone) p.line('Ph: ' + inv.seller.phone);
  if (inv.seller.gstin) p.line('GSTIN: ' + inv.seller.gstin);
  p.bold(true).line(inv.seller.gstin ? 'TAX INVOICE' : 'BILL OF SUPPLY').bold(false);
  if (opts.copy) p.line('(' + opts.copy + ')');
  if (inv.cancelled) p.bold(true).line('*** CANCELLED ***').bold(false);
  p.align('left').line(rule);
  columns('Bill: ' + inv.number, formatDate(inv.date), width).forEach((l) => p.line(l));
  if (inv.token) p.line('Token: ' + inv.token + (inv.order_type ? ' (' + inv.order_type + ')' : '') + (inv.table ? ' Table ' + inv.table : ''));
  if (inv.buyer.name && inv.buyer.name !== 'Walk-in customer') p.line('To: ' + inv.buyer.name + (inv.buyer.phone ? ' ' + inv.buyer.phone : ''));
  if (inv.buyer.gstin) p.line('GSTIN: ' + inv.buyer.gstin);
  p.line(rule);
  columns('Item', 'Amount', width).forEach((l) => p.bold(true).line(l).bold(false));
  for (const it of inv.items) {
    // The size goes in the item name ("Engine Oil 20W-40, 1 L"); the unit next to the quantity ("2 kg", "2 × 1 L").
    wrap(it.name + (it.variant ? ', ' + it.variant : ''), width).forEach((l) => p.line(l));
    columns('  ' + itemQty(it).replace('×', 'x') + ' x ' + amount(it.unit_price) + (it.discount ? ' -' + amount(it.discount) : ''), amount(it.total), width).forEach((l) => p.line(l));
    if (it.note) p.line('  * ' + it.note);
  }
  p.line(rule);
  const t = inv.totals;
  const row = (label: string, v: number) => columns(label, amount(v), width).forEach((l) => p.line(l));
  if (t.discount) row('Discount', -t.discount);
  row('Taxable value', t.taxable);
  if (t.cgst) row('CGST', t.cgst);
  if (t.sgst) row('SGST', t.sgst);
  if (t.igst) row('IGST', t.igst);
  if (t.cess) row('Cess', t.cess);
  if (t.round_off) row('Round off', t.round_off);
  p.bold(true).big(width >= 48);
  columns('TOTAL', 'Rs.' + amount(t.total), width >= 48 ? width / 2 : width).forEach((l) => p.line(l));
  p.big(false).bold(false);
  for (const pay of inv.payments) row('Paid (' + pay.method + ')', pay.amount);
  if (inv.change) row('Change', inv.change);
  if (inv.balance) {
    p.bold(true); row('BALANCE DUE', inv.balance); p.bold(false);
    if (inv.due_date) p.line('Please pay by ' + inv.due_date);
  }
  if (inv.savings > 0) p.align('center').line('You saved Rs.' + amount(inv.savings) + ' on MRP').align('left');
  p.line(rule).align('center');
  p.line(inv.item_count + ' item(s), qty ' + inv.quantity_total);
  if (opts.upiId && !inv.cancelled) {
    p.line('Scan to pay by UPI');
    p.qr(upiLink(opts.upiId, inv.seller.name, t.total, inv.number), width >= 48 ? 7 : 5);
    p.feed(1);
  }
  const footer = sale.design?.footer || 'Thank you! Visit again.';
  wrap(footer, width).forEach((l) => p.line(l));
  return p.cut();
}

/** Kitchen order ticket: token, items and notes, no prices. */
export function kot(sale: SaleDetail, width: 32 | 48 = 32): EscPos {
  const inv = sale.invoice;
  const p = new EscPos();
  p.align('center').bold(true).line('KITCHEN ORDER').big(true).line('Token ' + (inv.token ?? '-')).big(false).bold(false);
  p.line((inv.order_type ?? '') + (inv.table ? ' - Table ' + inv.table : '')).line(formatDate(inv.date)).align('left').line('-'.repeat(width));
  for (const it of inv.items) {
    p.bold(true);
    columns(it.name + (it.variant ? ' (' + it.variant + ')' : ''), 'x' + it.quantity, width).forEach((l) => p.line(l));
    p.bold(false);
    if (it.note) p.line('  * ' + it.note);
  }
  return p.line('-'.repeat(width)).cut();
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function base64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (b === undefined ? '=' : B64[(n >> 6) & 63]) + (c === undefined ? '=' : B64[n & 63]);
  }
  return out;
}

export type LabelOptions = { price: boolean; mrp: boolean; shop: string | null };

/** Product labels on a receipt printer: shop, name, price, barcode; one after another with a cut. */
export function labels(
  p: { name: string; variant?: string; price: number; mrp: number | null; sku: string },
  code: { kind: 'ean13' | 'code128'; text: string },
  copies: number,
  width: 32 | 48 = 32,
  opts: LabelOptions = { price: true, mrp: true, shop: null },
): EscPos {
  const e = new EscPos();
  const dots = width === 48 ? 576 : 384;
  for (let i = 0; i < Math.max(1, Math.min(copies, 200)); i++) {
    e.align('center');
    if (opts.shop) e.line(opts.shop.slice(0, width));
    e.bold(true);
    wrap(p.name + (p.variant ? ' (' + p.variant + ')' : ''), width).slice(0, 2).forEach((l) => e.line(l));
    e.bold(false);
    if (opts.price) {
      e.bold(true).big(true).line('Rs.' + amount(p.price)).big(false).bold(false);
      if (opts.mrp && p.mrp && p.mrp > p.price) e.line('MRP Rs.' + amount(p.mrp) + ' (incl. of all taxes)');
    }
    e.barcode(code.kind, code.text, dots, 70);
    e.feed(1).line(code.text === p.sku ? '' : 'SKU ' + p.sku);
    e.cut();
  }
  return e;
}

/** "2 kg", "3 pairs", "1 pc"; "2 × 1 L" for a measured item in a size. Older servers send no label: made here. */
export function itemQty(it: { quantity: string; unit: string; variant?: string; qty_label?: string }): string {
  if (it.qty_label) return it.qty_label;
  const size = (it.variant ?? '').split(' / ')[0].trim();
  return qtyLabel(it.quantity, it.unit, /^\d/.test(size) ? size : null);
}
