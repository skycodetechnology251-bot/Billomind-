/** Money comes from BilloMind in paise (integers). */
export function rupees(paise: number | null | undefined, opts: { decimals?: boolean } = {}): string {
  const v = (paise ?? 0) / 100;
  const decimals = opts.decimals ?? true;
  return '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: decimals ? 2 : 0, maximumFractionDigits: decimals ? 2 : 0 });
}

/** "123.5" → 12350 paise (what the user types). */
export function toPaise(text: string | number | null | undefined): number {
  if (text === null || text === undefined || text === '') return 0;
  const n = typeof text === 'number' ? text : parseFloat(String(text).replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

/** 12350 → "123.50" for an input field. */
export function paiseToInput(paise: number | null | undefined): string {
  if (paise === null || paise === undefined) return '';
  return (paise / 100).toFixed(2).replace(/\.00$/, '');
}

/** Quantities are strings with up to 3 decimals ("1", "0.25"). */
export function qty(v: string | number): string {
  const n = typeof v === 'number' ? v : parseFloat(v);
  if (!Number.isFinite(n)) return '0';
  return String(Math.round(n * 1000) / 1000);
}

/** Line amount the way the server rounds it: price × milli-quantity / 1000, half up. */
export function lineAmount(pricePaise: number, quantity: string | number): number {
  const milli = Math.round((typeof quantity === 'number' ? quantity : parseFloat(quantity || '0')) * 1000);
  return Math.floor((pricePaise * milli + 500) / 1000);
}

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function dateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) + ', ' + d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}
