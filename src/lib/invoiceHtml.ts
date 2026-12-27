/** The bill as an HTML page, turned into a PDF (expo-print) to share on WhatsApp or print with the phone. */
import { amount } from './escpos';
import { qrSvg, upiLink } from './qr';
import type { SaleDetail } from './types';

const esc = (s: string | number | null | undefined) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

export function invoiceHtml(sale: SaleDetail, opts: { thermal?: boolean; brand?: string } = {}): string {
  const inv = sale.invoice;
  const brand = opts.brand ?? '#CF2C44';
  const t = inv.totals;
  const thermal = !!opts.thermal;
  const rows = inv.items.map((it, i) => `
    <tr>
      <td>${i + 1}</td>
      <td><b>${esc(it.name)}</b>${it.variant ? ` <span class="m">(${esc(it.variant)})</span>` : ''}${it.hsn && !thermal ? `<div class="m">HSN ${esc(it.hsn)} · GST ${esc(it.rate)}%</div>` : ''}${it.note ? `<div class="m">${esc(it.note)}</div>` : ''}</td>
      <td class="r">${esc(it.quantity)}</td>
      <td class="r">${amount(it.unit_price)}</td>
      ${thermal ? '' : `<td class="r">${it.discount ? amount(it.discount) : '—'}</td><td class="r">${amount(it.taxable)}</td><td class="r">${amount(it.tax)}</td>`}
      <td class="r"><b>${amount(it.total)}</b></td>
    </tr>`).join('');
  const line = (label: string, v: number, strong = false) => v ? `<tr${strong ? ' class="grand"' : ''}><td>${esc(label)}</td><td class="r">${amount(v)}</td></tr>` : '';
  const upi = sale.design?.upi_id && !inv.cancelled ? upiLink(sale.design.upi_id, inv.seller.name, t.total, inv.number) : null;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(inv.number)}</title>
<style>
  @page { size: ${thermal ? '80mm auto' : 'A4'}; margin: ${thermal ? '4mm' : '12mm'}; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Roboto, "Noto Sans", Arial, sans-serif; color: #1c1917; font-size: ${thermal ? '11px' : '12px'}; margin: 0; }
  .head { display: flex; justify-content: space-between; gap: 16px; border-bottom: 3px solid ${brand}; padding-bottom: 10px; ${thermal ? 'flex-direction: column; text-align: center;' : ''} }
  .seller h1 { margin: 0 0 2px; font-size: ${thermal ? '16px' : '22px'}; color: ${brand}; }
  .m { color: #78716c; font-size: 0.9em; }
  .title { font-size: ${thermal ? '13px' : '16px'}; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
  .meta { text-align: ${thermal ? 'center' : 'right'}; }
  .boxes { display: flex; gap: 12px; margin: 12px 0; ${thermal ? 'flex-direction: column;' : ''} }
  .box { flex: 1; border: 1px solid #e7e5e4; border-radius: 8px; padding: 8px 10px; }
  .box h3 { margin: 0 0 4px; font-size: 10px; text-transform: uppercase; color: #78716c; letter-spacing: .08em; }
  table { width: 100%; border-collapse: collapse; }
  .items th { background: ${brand}; color: #fff; text-align: left; padding: 6px; font-size: 10px; text-transform: uppercase; }
  .items td { padding: 6px; border-bottom: 1px solid #f0efed; vertical-align: top; }
  .r { text-align: right; white-space: nowrap; }
  .sum { margin-top: 10px; display: flex; justify-content: flex-end; gap: 16px; ${thermal ? 'flex-direction: column;' : ''} }
  .sum table { width: ${thermal ? '100%' : '45%'}; }
  .sum td { padding: 4px 6px; }
  .grand td { font-size: 16px; font-weight: 800; border-top: 2px solid ${brand}; color: ${brand}; }
  .words { margin-top: 8px; font-style: italic; }
  .cancel { color: #dc2626; font-weight: 800; font-size: 18px; text-align: center; border: 2px solid #dc2626; padding: 4px; margin: 8px 0; }
  .foot { margin-top: 18px; text-align: center; color: #57534e; }
  .save { background: #ecfdf5; color: #047857; padding: 6px 8px; border-radius: 6px; margin-top: 8px; text-align: center; font-weight: 600; }
</style></head><body>
  <div class="head">
    <div class="seller">
      ${inv.seller.logo ? `<img src="${esc(inv.seller.logo)}" style="max-height:48px;max-width:160px;margin-bottom:4px" />` : ''}
      <h1>${esc(inv.seller.name)}</h1>
      ${inv.seller.legal_name && inv.seller.legal_name !== inv.seller.name ? `<div>${esc(inv.seller.legal_name)}</div>` : ''}
      <div class="m">${esc(inv.seller.address)}</div>
      <div class="m">${[inv.seller.phone, inv.seller.email].filter(Boolean).map(esc).join(' · ')}</div>
      ${inv.seller.gstin ? `<div><b>GSTIN</b> ${esc(inv.seller.gstin)}</div>` : ''}
    </div>
    <div class="meta">
      <div class="title">${inv.seller.gstin ? 'Tax invoice' : 'Bill of supply'}</div>
      <div><b>${esc(inv.number)}</b></div>
      <div class="m">${esc(new Date(inv.date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))}</div>
      ${inv.token ? `<div>Token <b>${esc(inv.token)}</b>${inv.order_type ? ' · ' + esc(inv.order_type) : ''}${inv.table ? ' · Table ' + esc(inv.table) : ''}</div>` : ''}
    </div>
  </div>
  ${inv.cancelled ? '<div class="cancel">CANCELLED</div>' : ''}
  <div class="boxes">
    <div class="box"><h3>Bill to</h3><b>${esc(inv.buyer.name)}</b>${inv.buyer.phone ? `<div>${esc(inv.buyer.phone)}</div>` : ''}${inv.buyer.gstin ? `<div>GSTIN ${esc(inv.buyer.gstin)}</div>` : ''}</div>
    <div class="box"><h3>Place of supply</h3>${esc(inv.place_of_supply)}<div class="m">${inv.supply_type === 'inter' ? 'IGST' : 'CGST + SGST'}</div></div>
  </div>
  <table class="items">
    <thead><tr><th>#</th><th>Item</th><th class="r">Qty</th><th class="r">Rate</th>${thermal ? '' : '<th class="r">Disc.</th><th class="r">Taxable</th><th class="r">GST</th>'}<th class="r">Amount</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="sum">
    ${upi ? `<div style="text-align:center">${qrSvg(upi, 120)}<div class="m">Scan to pay by UPI<br>${esc(sale.design.upi_id)}</div></div>` : ''}
    <table>
      ${line('Gross', t.gross)}
      ${t.discount ? `<tr><td>Discount</td><td class="r">− ${amount(t.discount)}</td></tr>` : ''}
      ${line('Taxable value', t.taxable)}
      ${line('CGST', t.cgst)}${line('SGST', t.sgst)}${line('IGST', t.igst)}${line('Cess', t.cess)}
      ${t.round_off ? `<tr><td>Round off</td><td class="r">${amount(t.round_off)}</td></tr>` : ''}
      <tr class="grand"><td>Total</td><td class="r">₹${amount(t.total)}</td></tr>
      ${inv.payments.map((p) => `<tr><td class="m">Paid · ${esc(p.method)}</td><td class="r m">${amount(p.amount)}</td></tr>`).join('')}
      ${inv.change ? `<tr><td class="m">Change</td><td class="r m">${amount(inv.change)}</td></tr>` : ''}
      ${inv.balance ? `<tr class="grand"><td>Balance due</td><td class="r">₹${amount(inv.balance)}</td></tr>${inv.due_date ? `<tr><td colspan="2" class="m">Please pay by ${esc(inv.due_date)}</td></tr>` : ''}` : ''}
    </table>
  </div>
  <div class="words">${esc(inv.amount_in_words)}</div>
  ${inv.savings > 0 && sale.design?.show_savings !== false ? `<div class="save">You saved ₹${amount(inv.savings)} on MRP</div>` : ''}
  ${sale.design?.terms ? `<div class="m" style="margin-top:10px;white-space:pre-line">${esc(sale.design.terms)}</div>` : ''}
  <div class="foot">${esc(sale.design?.footer || 'Thank you! Visit again.')}${inv.cashier ? `<div class="m">Billed by ${esc(inv.cashier)}</div>` : ''}</div>
</body></html>`;
}
