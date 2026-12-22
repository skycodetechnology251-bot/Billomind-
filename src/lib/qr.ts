import qrcodeGenerator from 'qrcode-generator';

/** QR codes made on the phone (no outside service sees payment details). */
export function qrMatrix(text: string): boolean[][] {
  const q = qrcodeGenerator(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
}

export function qrSvg(text: string, size = 140): string {
  const m = qrMatrix(text);
  const n = m.length;
  const cell = size / (n + 4);
  let path = '';
  m.forEach((row, r) => row.forEach((on, c) => { if (on) path += `M${(c + 2) * cell} ${(r + 2) * cell}h${cell}v${cell}h-${cell}z`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="100%" height="100%" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}

/** UPI "pay" link for any UPI app (GPay, PhonePe, Paytm, BHIM). */
export function upiLink(vpa: string, payee: string, paise: number, note: string): string {
  return `upi://pay?pa=${encodeURIComponent(vpa)}&pn=${encodeURIComponent(payee)}&am=${(paise / 100).toFixed(2)}&tn=${encodeURIComponent(note)}&cu=INR`;
}
