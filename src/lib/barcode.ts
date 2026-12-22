/**
 * Barcodes drawn on the phone, the same kinds as BilloMind's website labels:
 * EAN-13 for 13-digit barcode numbers (in-store codes start with 2), Code 128 for anything else (SKUs).
 * The result is a string of modules: "1" = black bar, "0" = space.
 */

export type BarcodeKind = 'ean13' | 'code128';

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

/** Check digit for the first 12 digits of an EAN-13. */
export function eanCheckDigit(d12: string): number {
  const sum = d12.split('').reduce((s, ch, i) => s + Number(ch) * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10;
}

export function isEan13(code: string): boolean {
  return /^\d{13}$/.test(code) && eanCheckDigit(code.slice(0, 12)) === Number(code[12]);
}

export function ean13(code: string): string {
  if (!isEan13(code)) throw new Error('Not a valid EAN-13: ' + code);
  const d = code.split('').map(Number);
  let out = '101';
  for (let i = 1; i <= 6; i++) out += (PARITY[d[0]][i - 1] === 'L' ? L : G)[d[i]];
  out += '01010';
  for (let i = 7; i <= 12; i++) out += R[d[i]];
  return out + '101';
}

// Code 128 bar/space widths for values 0–106 (106 = stop, has 7 elements).
const C128 = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222',
  '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321',
  '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121',
  '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224',
  '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113',
  '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];
const START_B = 104, START_C = 105, CODE_B = 100, CODE_C = 99, STOP = 106;

/** Code 128 values: subset C for runs of 4+ digits (shorter), subset B for the rest. */
export function code128Values(text: string): number[] {
  const s = text.replace(/[^\x20-\x7e]/g, '?');
  if (!s) throw new Error('Nothing to encode');
  const vals: number[] = [];
  const digitRun = (i: number) => { let j = i; while (j < s.length && s[j] >= '0' && s[j] <= '9') j++; return j - i; };
  let set: 'B' | 'C' = digitRun(0) >= 4 && digitRun(0) % 2 === 0 ? 'C' : 'B';
  vals.push(set === 'C' ? START_C : START_B);
  let i = 0;
  while (i < s.length) {
    const run = digitRun(i);
    if (set === 'B' && run >= 4) {
      if (run % 2) { vals.push(s.charCodeAt(i) - 32); i++; }  // odd run: one digit in B first
      vals.push(CODE_C); set = 'C';
    }
    if (set === 'C') {
      if (digitRun(i) >= 2) { vals.push(Number(s.substr(i, 2))); i += 2; continue; }
      vals.push(CODE_B); set = 'B';
    }
    vals.push(s.charCodeAt(i) - 32);
    i++;
  }
  const check = vals.reduce((sum, v, k) => sum + v * (k === 0 ? 1 : k), 0) % 103;
  return [...vals, check, STOP];
}

export function code128(text: string): string {
  return code128Values(text).map((v) => C128[v].split('').map((w, k) => (k % 2 ? '0' : '1').repeat(Number(w))).join('')).join('');
}

/** The barcode for a product: its EAN-13 barcode number, else its barcode/SKU in Code 128. */
export function productBarcode(p: { barcode: string | null; sku: string }): { kind: BarcodeKind; text: string; modules: string } {
  const code = (p.barcode ?? '').trim();
  if (isEan13(code)) return { kind: 'ean13', text: code, modules: ean13(code) };
  const text = code || p.sku;
  return { kind: 'code128', text, modules: code128(text) };
}

/** Bars as SVG (for labels in PDF). Quiet zone of 10 modules each side. */
export function barcodeSvg(modules: string, width: number, height: number): string {
  const n = modules.length + 20;
  const w = width / n;
  let d = '';
  for (let i = 0; i < modules.length; i++) {
    if (modules[i] !== '1') continue;
    let j = i;
    while (j < modules.length && modules[j] === '1') j++;
    d += `M${((i + 10) * w).toFixed(3)} 0h${((j - i) * w).toFixed(3)}v${height}h-${((j - i) * w).toFixed(3)}z`;
    i = j - 1;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
