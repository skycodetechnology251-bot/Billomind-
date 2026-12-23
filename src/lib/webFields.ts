import type { WebField, WebsiteCategory } from './types';

export type AttrValue = string | boolean;

/** The website category the form is filling in for — chosen, else matched to the shop category, else the current one, else the default. */
export function effectiveCategory(
  cats: WebsiteCategory[], chosen: number | null, localCategoryId: number | null, current: number | null, fallback: number | null,
): WebsiteCategory | null {
  const byId = (id: number | null) => (id ? cats.find((c) => c.id === id) ?? null : null);
  const local = localCategoryId ? cats.find((c) => c.category_id === localCategoryId) ?? null : null;
  return byId(chosen) ?? local ?? byId(current) ?? byId(fallback);
}

/** Whether the category takes sizes / colours (when publishing); anything else keeps both. */
export function variantsFor(cat: WebsiteCategory | null, publishing: boolean): { size: boolean; colour: boolean } {
  const opt = cat?.variant_options ?? 'size_color';
  if (!publishing) return { size: true, colour: true };
  return { size: opt === 'size_color' || opt === 'size', colour: opt === 'size_color' || opt === 'color' };
}

export function isFilled(f: WebField, v: AttrValue | undefined): boolean {
  if (f.type === 'yesno') return true; // a switch always has an answer
  return v !== undefined && String(v).trim() !== '';
}

/** Labels of the required fields still empty. */
export function missingRequired(fields: WebField[], values: Record<string, AttrValue>): string[] {
  return fields.filter((f) => f.required && !isFilled(f, values[f.key])).map((f) => f.label);
}

/** Values to send, as the web form sends them: yes/no as 1/0, blanks left out, only this category's keys. */
export function attributesPayload(fields: WebField[], values: Record<string, AttrValue>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of fields) {
    const v = values[f.key];
    if (f.type === 'yesno') out[f.key] = v === true || v === '1' || v === 'true' ? '1' : '0';
    else if (v !== undefined && String(v).trim() !== '') out[f.key] = String(v).trim();
  }
  return out;
}

/** Saved values (numbers, booleans) turned into form values. */
export function formValues(saved: Record<string, string | number | boolean> | null | undefined): Record<string, AttrValue> {
  return Object.fromEntries(Object.entries(saved ?? {}).map(([k, v]) => [k, typeof v === 'boolean' ? v : String(v)]));
}

/** Flattens nested values into FormData keys: a[] for lists of strings, a[0][b] for lists of objects, a[k] for objects. */
export function appendForm(fd: { append: (k: string, v: string) => void }, key: string, v: unknown): void {
  if (v === null || v === undefined) return;
  if (Array.isArray(v)) {
    v.forEach((x, i) => (typeof x === 'object' && x !== null ? appendForm(fd, `${key}[${i}]`, x) : fd.append(key + '[]', String(x))));
  } else if (typeof v === 'object') {
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) appendForm(fd, `${key}[${k}]`, x);
  } else fd.append(key, String(v));
}
