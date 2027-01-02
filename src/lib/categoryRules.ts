/**
 * Category rules (CrazyShoppe 1.38) on the phone: which units and sizes a category allows, checked the same way
 * as on the server so mistakes show before saving. The server checks again and its answer wins.
 */
import type { Bootstrap, CategoryRules, WebsiteCategory } from './types';

const ONE: Record<string, string> = { pcs: 'pc', pairs: 'pair', sets: 'set', packs: 'pack', boxes: 'box', bottles: 'bottle', tubes: 'tube', reams: 'ream' };
export const MEASURED = ['g', 'kg', 'ml', 'L', 'm'];

/** Rules for "anything goes", for servers older than 1.16.10. */
export function anyRules(boot: Bootstrap | null): CategoryRules {
  return boot?.any_rules ?? {
    category: '', units: Object.entries(boot?.units ?? { pcs: 'Pieces' }).map(([key, name]) => ({ key, name })), default_unit: 'pcs',
    sizes: null, suggestions: [], variant_options: 'size_color', fields: [], size_chart: null, managed: false, source: 'none',
  };
}

/** The rules in use: the website category (linked store) when chosen, else the BilloMind category, else anything. */
export function rulesFor(boot: Bootstrap | null, categoryId: number | null, webCat?: WebsiteCategory | null): CategoryRules {
  if (webCat?.rules) return webCat.rules;
  const c = categoryId ? boot?.categories.find((x) => x.id === categoryId) : undefined;
  return c?.rules ?? anyRules(boot);
}

export const usesSizes = (r: CategoryRules) => r.variant_options === 'size_color' || r.variant_options === 'size';
export const usesColours = (r: CategoryRules) => r.variant_options === 'size_color' || r.variant_options === 'color';

/** A size fits when it matches a WHOLE pattern (case ignored) or equals an extra size. An unreadable pattern lets the server decide. */
export function allowsSize(r: CategoryRules, size: string): boolean {
  if (!r.sizes) return true;
  const s = size.trim();
  if (r.sizes.extra.some((x) => x.toLowerCase() === s.toLowerCase())) return true;
  let unreadable = false;
  for (const t of r.sizes.types) {
    let re: RegExp;
    try { re = new RegExp('^(?:' + t.pattern + ')$', 'iu'); } catch { unreadable = true; continue; }
    if (re.test(s)) return true;
  }
  return unreadable;
}

export function sizeError(r: CategoryRules, size: string): string | null {
  if (allowsSize(r, size)) return null;
  const names = (r.sizes?.types ?? []).map((t) => t.name).concat(r.sizes?.extra.length ? [r.sizes.extra.join(', ')] : []);
  const eg = r.suggestions[0];
  return `Size "${size.trim()}" cannot be used for ${r.category}. Allowed: ${names.join(', ')}${eg ? `, e.g. ${eg}` : ''}.`;
}

export function unitError(r: CategoryRules, unit: string, names: Record<string, string> = {}): string | null {
  if (r.units.some((u) => u.key === unit)) return null;
  const name = names[unit] ?? unit;
  return `${name} cannot be used for ${r.category}. Choose one of: ${r.units.map((u) => u.name).join(', ')}.`;
}

/** "Price per kg", "Price per pair"; "Price" for pieces, and for a measured item sold in sizes (500 ml, 1 L). */
export function priceLabel(unit: string, hasSizes: boolean): string {
  if (!unit || unit === 'pcs' || (hasSizes && MEASURED.includes(unit))) return 'Price';
  return `Price per ${ONE[unit] ?? unit}`;
}

/** "2 kg", "3 pairs", "1 pc"; a measured item in a size prints its count: "2 × 1 L". */
export function qtyLabel(qty: string | number, unit: string, size?: string | null): string {
  const q = String(qty).includes('.') ? String(Number(qty)) : String(qty);
  const key = unit === 'l' ? 'L' : unit === 'box' ? 'boxes' : unit === 'pack' ? 'packs' : unit;
  if (size && size.trim() && MEASURED.includes(key)) return `${q} × ${size.trim()}`;
  return `${q} ${ONE[key] && Number(q) === 1 ? ONE[key] : key}`.trim();
}

/** Categories grouped as Main › Sub for the picker. */
export function grouped(boot: Bootstrap | null, only?: { id: number }[]): { main: { id: number; name: string }; subs: { id: number; name: string }[] }[] {
  const allowed = only ? new Set(only.map((c) => c.id)) : null;
  const all = (boot?.categories ?? []).filter((c) => !allowed || allowed.has(c.id));
  const mains = all.filter((c) => !c.parent_id);
  return mains.map((m) => ({ main: m, subs: all.filter((c) => c.parent_id === m.id) }));
}
