/**
 * The product form follows the kind of business (the account's business types):
 * a clothing shop gets sizes, colours and fabric; a café gets a short menu-item form; a grocery gets weight units;
 * an IT agency gets service items with SAC codes, and so on. An account with several types picks one per item.
 */
export type Kind = 'garments' | 'cafe' | 'grocery' | 'pharmacy' | 'hardware' | 'retail' | 'services';

export type KindSpec = {
  label: string;
  title: string;
  namePlaceholder: string;
  gst: number;
  units: string[];
  trackStock: boolean;
  barcode: boolean;
  mrp: boolean;
  cost: boolean;
  hsnLabel: string;
  sizes: boolean;
  colour: boolean;
  fabric: boolean;
  pattern: boolean;
  photo: boolean;
  hint?: string;
};

export const KINDS: Record<Kind, KindSpec> = {
  garments: { label: 'Clothing', title: 'New garment', namePlaceholder: 'e.g. Cotton Kurta', gst: 5, units: ['pcs', 'packs', 'pairs', 'sets'], trackStock: true,
    barcode: true, mrp: true, cost: true, hsnLabel: 'HSN (e.g. 6204)', sizes: true, colour: true, fabric: true, pattern: true, photo: true,
    hint: 'Tick several sizes to make one style with a size each (own barcode and stock). Garments: 5% GST up to ₹2,500 a piece; pick 18% for dearer pieces.' },
  cafe: { label: 'Menu item', title: 'New menu item', namePlaceholder: 'e.g. Filter Coffee', gst: 5, units: ['pcs'], trackStock: false,
    barcode: true, mrp: true, cost: true, hsnLabel: 'HSN / SAC', sizes: false, colour: false, fabric: false, pattern: false, photo: true,
    hint: 'Restaurant and café food is 5% GST. Switch on stock and MRP only for packed items (water bottles, cakes).' },
  grocery: { label: 'Grocery', title: 'New grocery item', namePlaceholder: 'e.g. Toor Dal', gst: 5, units: ['kg', 'g', 'L', 'ml', 'pcs', 'packs'], trackStock: true,
    barcode: true, mrp: true, cost: true, hsnLabel: 'HSN (e.g. 0713)', sizes: false, colour: false, fabric: false, pattern: false, photo: true,
    hint: 'Sold loose? Choose kg or litre and set the price per kg; at billing type 0.25 for 250 g.' },
  pharmacy: { label: 'Medicine', title: 'New medicine', namePlaceholder: 'e.g. Paracetamol 500 mg (strip of 10)', gst: 5, units: ['pcs', 'boxes', 'packs', 'bottles', 'tubes', 'ml'], trackStock: true,
    barcode: true, mrp: true, cost: true, hsnLabel: 'HSN (needed on medicine bills, e.g. 3004)', sizes: false, colour: false, fabric: false, pattern: false, photo: false,
    hint: 'Never sell above the printed MRP. Most medicines are 5% GST.' },
  hardware: { label: 'Hardware', title: 'New item', namePlaceholder: 'e.g. PVC Pipe 1 inch', gst: 18, units: ['pcs', 'm', 'boxes', 'kg', 'packs', 'sets', 'dozen'], trackStock: true,
    barcode: true, mrp: true, cost: true, hsnLabel: 'HSN (e.g. 3917)', sizes: false, colour: true, fabric: false, pattern: false, photo: true },
  retail: { label: 'Product', title: 'New product', namePlaceholder: 'e.g. Steel Water Bottle 1 L', gst: 18, units: ['pcs', 'boxes', 'packs', 'kg', 'L', 'm', 'dozen'], trackStock: true,
    barcode: true, mrp: true, cost: true, hsnLabel: 'HSN / SAC', sizes: false, colour: true, fabric: false, pattern: true, photo: true },
  services: { label: 'Service', title: 'New service item', namePlaceholder: 'e.g. Website maintenance (yearly)', gst: 18, units: ['pcs'], trackStock: false,
    barcode: false, mrp: false, cost: false, hsnLabel: 'SAC (e.g. 998314)', sizes: false, colour: false, fabric: false, pattern: false, photo: false,
    hint: 'Used on quotations and invoices. Domains and hosting renewals are set up under Renewals.' },
};

const BY_TYPE: Record<string, Kind> = {
  garments: 'garments', cafe: 'cafe', restaurant: 'cafe', grocery: 'grocery', pharmacy: 'pharmacy', hardware: 'hardware',
  retail: 'retail', ecommerce: 'retail', it_services: 'services',
};

/** The kinds this account sells, most specific first (an e-commerce clothing shop is "garments"). */
export function kindsFor(types: string[]): Kind[] {
  const out: Kind[] = [];
  const order: Kind[] = ['garments', 'cafe', 'grocery', 'pharmacy', 'hardware', 'retail', 'services'];
  for (const k of order) if (types.some((t) => BY_TYPE[t] === k)) out.push(k);
  // An online clothing seller does not need a separate "Product" choice.
  if (out.includes('retail') && out.length > 1 && types.includes('ecommerce') && !types.includes('retail')) out.splice(out.indexOf('retail'), 1);
  return out.length ? out : ['retail'];
}

/** The kind an existing product looks like (for editing). */
export function kindOf(p: { size: string | null; color: string | null; unit: string; track_stock: boolean }, kinds: Kind[]): Kind {
  if (p.size && kinds.includes('garments')) return 'garments';
  if (!p.track_stock && kinds.includes('cafe')) return 'cafe';
  if (!p.track_stock && kinds.includes('services')) return 'services';
  if (['kg', 'g', 'l', 'L', 'ml'].includes(p.unit) && kinds.includes('grocery')) return 'grocery';
  return kinds[0];
}
