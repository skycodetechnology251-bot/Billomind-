/** Product labels as a PDF: single 50 × 25 mm labels (label printers) or an A4 sheet of 3 × 8 (sticker sheets). */
import { barcodeSvg } from './barcode';
import { amount } from './escpos';

export type LabelSize = 'single' | 'a4';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

export function labelHtml(
  p: { name: string; variant?: string; price: number; mrp: number | null; sku: string },
  code: { modules: string; text: string },
  copies: number,
  size: LabelSize,
  opts: { price: boolean; mrp: boolean; shop: string | null },
): string {
  const n = Math.max(1, Math.min(copies, 240));
  const one = `
    <div class="l">
      ${opts.shop ? `<div class="shop">${esc(opts.shop)}</div>` : ''}
      <div class="name">${esc(p.name)}${p.variant ? ` <span>(${esc(p.variant)})</span>` : ''}</div>
      ${opts.price ? `<div class="price">₹${amount(p.price)}${opts.mrp && p.mrp && p.mrp > p.price ? ` <s>MRP ₹${amount(p.mrp)}</s>` : ''}</div>` : ''}
      <div class="bars">${barcodeSvg(code.modules, 300, 60)}</div>
      <div class="code">${esc(code.text)}</div>
    </div>`;
  const page = size === 'single'
    ? '@page { size: 50mm 25mm; margin: 0; } .l { width: 50mm; height: 25mm; page-break-after: always; padding: 1.2mm 2mm; }'
    : '@page { size: A4; margin: 10mm 7mm; } .sheet { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0 2mm; } .l { height: 34mm; padding: 2mm 3mm; border: 0.2mm dashed #ccc; page-break-inside: avoid; }';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(p.name)} labels</title><style>
    ${page}
    * { box-sizing: border-box; margin: 0; }
    body { font-family: -apple-system, Roboto, Arial, sans-serif; color: #000; }
    .l { display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden; text-align: center; }
    .shop { font-size: 6.5pt; color: #333; }
    .name { font-size: 7.5pt; font-weight: 700; line-height: 1.1; max-height: 2.2em; overflow: hidden; }
    .name span { font-weight: 400; }
    .price { font-size: 9pt; font-weight: 800; }
    .price s { font-size: 6pt; font-weight: 400; color: #444; }
    .bars { width: 100%; height: ${size === 'single' ? '8mm' : '11mm'}; }
    .bars svg { width: 100%; height: 100%; }
    .code { font-size: 6.5pt; letter-spacing: 0.06em; font-family: monospace; }
  </style></head><body><div class="sheet">${Array.from({ length: n }, () => one).join('')}</div></body></html>`;
}
