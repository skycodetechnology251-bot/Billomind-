/**
 * Product labels as a PDF. Sheets: A4, A5 or Letter, with 1 to 5 labels across (rows fill the page).
 * Roll: one 50 × 25 mm label per page, for label printers.
 */
import { barcodeSvg } from './barcode';
import { priceLabel } from './categoryRules';
import { amount } from './escpos';

export type Paper = 'a4' | 'a5' | 'letter' | 'roll';
export const PAPERS: Record<Paper, { label: string; w: number; h: number }> = {
  a4: { label: 'A4', w: 210, h: 297 },
  a5: { label: 'A5', w: 148, h: 210 },
  letter: { label: 'Letter', w: 215.9, h: 279.4 },
  roll: { label: 'Label roll 50×25 mm', w: 50, h: 25 },
};

const MARGIN = 8;   // mm, page edge
const GAP = 2;      // mm, between labels

/** Label size and how many fit on one page. */
export function labelGrid(paper: Paper, columns: number): { cols: number; rows: number; perPage: number; w: number; h: number } {
  if (paper === 'roll') return { cols: 1, rows: 1, perPage: 1, w: 50, h: 25 };
  const P = PAPERS[paper];
  const cols = Math.max(1, Math.min(5, Math.round(columns)));
  const w = (P.w - 2 * MARGIN - (cols - 1) * GAP) / cols;
  // Wide labels stay short (barcode + text); narrow ones keep a readable barcode.
  const h = Math.max(22, Math.min(45, w * 0.5));
  const rows = Math.max(1, Math.floor((P.h - 2 * MARGIN + GAP) / (h + GAP)));
  return { cols, rows, perPage: cols * rows, w, h };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

/** " / kg" after a price per kilogram (none for pieces, or for a measured item sold in sizes). */
function perUnit(unit: string | undefined, sized: boolean): string {
  const l = priceLabel(unit ?? 'pcs', sized);
  return l === 'Price' ? '' : ` <s style="text-decoration:none">/ ${esc(l.slice('Price per '.length))}</s>`;
}

export function labelHtml(
  p: { name: string; variant?: string; price: number; mrp: number | null; sku: string; unit?: string; size?: string | null },
  code: { modules: string; text: string },
  copies: number,
  paper: Paper,
  columns: number,
  opts: { price: boolean; mrp: boolean; shop: string | null },
): string {
  const n = Math.max(1, Math.min(copies, 500));
  const g = labelGrid(paper, columns);
  const P = PAPERS[paper];
  // Text scales with the label width (5 across on A5 is tiny; 1 across on A4 is big).
  const k = Math.max(0.7, Math.min(1.8, g.w / 50, g.h / 25));
  const fs = (pt: number) => (pt * k).toFixed(2) + 'pt';
  const one = `
    <div class="l">
      ${opts.shop ? `<div class="shop">${esc(opts.shop)}</div>` : ''}
      <div class="name">${esc(p.name)}${p.variant ? `, <span>${esc(p.variant)}</span>` : ''}</div>
      ${opts.price ? `<div class="price">₹${amount(p.price)}${perUnit(p.unit, !!p.size)}${opts.mrp && p.mrp && p.mrp > p.price ? ` <s>MRP ₹${amount(p.mrp)}</s>` : ''}</div>` : ''}
      <div class="bars">${barcodeSvg(code.modules, 300, 60)}</div>
      <div class="code">${esc(code.text)}</div>
    </div>`;
  const roll = paper === 'roll';
  const page = roll
    ? `@page { size: 50mm 25mm; margin: 0; } .sheet { display: block; } .l { width: 50mm; height: 25mm; page-break-after: always; padding: 1.2mm 2mm; }`
    : `@page { size: ${P.w}mm ${P.h}mm; margin: ${MARGIN}mm; }
       .sheet { display: grid; grid-template-columns: repeat(${g.cols}, ${g.w.toFixed(2)}mm); grid-auto-rows: ${g.h.toFixed(2)}mm; gap: ${GAP}mm; }
       .l { padding: 1.5mm 2mm; border: 0.2mm dashed #ccc; page-break-inside: avoid; break-inside: avoid; }`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(p.name)} labels</title><style>
    ${page}
    * { box-sizing: border-box; margin: 0; }
    body { font-family: -apple-system, Roboto, Arial, sans-serif; color: #000; }
    .l { display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden; text-align: center; }
    .shop { font-size: ${roll ? '6.5pt' : fs(6.5)}; color: #333; }
    .name { font-size: ${roll ? '7.5pt' : fs(7.5)}; font-weight: 700; line-height: 1.1; max-height: 2.2em; overflow: hidden; }
    .name span { font-weight: 400; }
    .price { font-size: ${roll ? '9pt' : fs(9)}; font-weight: 800; }
    .price s { font-size: 0.65em; font-weight: 400; color: #444; }
    .bars { width: 100%; height: ${roll ? '8mm' : Math.max(7, g.h * 0.36).toFixed(1) + 'mm'}; }
    .bars svg { width: 100%; height: 100%; }
    .code { font-size: ${roll ? '6.5pt' : fs(6.5)}; letter-spacing: 0.06em; font-family: monospace; }
  </style></head><body><div class="sheet">${Array.from({ length: n }, () => one).join('')}</div></body></html>`;
}
