import { PermissionsAndroid, Platform } from 'react-native';

import BmPrinter, { type PrinterDevice } from '../../modules/bm-printer';
import { kot, labels, receipt, type LabelOptions } from './escpos';
import { storage } from './storage';
import type { SaleDetail } from './types';

export type PrinterSettings = {
  /** none = share/print as PDF only */
  kind: 'none' | 'classic' | 'ble';
  address: string;
  name: string;
  /** characters per line: 32 for 58 mm paper, 48 for 80 mm */
  width: 32 | 48;
  /** print as soon as a bill is saved */
  autoPrint: boolean;
  /** also print a kitchen ticket (cafés) */
  kot: boolean;
  /** UPI QR on the receipt */
  upiQr: boolean;
};

export const DEFAULT_PRINTER: PrinterSettings = { kind: 'none', address: '', name: '', width: 32, autoPrint: false, kot: false, upiQr: true };
const KEY = 'billomind.printer';

export const printer = {
  /** Whether this build has the Bluetooth printing code (not in Expo Go or the browser). */
  available: () => BmPrinter !== null,

  load: () => storage.getJson<PrinterSettings>(KEY, DEFAULT_PRINTER),
  save: (s: PrinterSettings) => storage.setJson(KEY, s),

  /** Asks for Bluetooth permission (Android 12+: nearby devices). */
  async permit(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;
    const api = typeof Platform.Version === 'number' ? Platform.Version : parseInt(String(Platform.Version), 10);
    // Android 11 and older: paired printers need no permission. The app does not ask for
    // precise location, so a nearby (BLE) search there finds nothing and paired printers are used.
    if (api < 31) return true;
    const wanted = [PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT, PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN];
    const res = await PermissionsAndroid.requestMultiple(wanted);
    return wanted.every((p) => res[p] === PermissionsAndroid.RESULTS.GRANTED);
  },

  /** Paired printers (Android) and BLE printers found nearby. */
  async devices(scanMs = 5000): Promise<PrinterDevice[]> {
    if (!BmPrinter) throw new Error('Bluetooth printing needs the BilloMind app build (not Expo Go or the browser).');
    if (!(await this.permit())) throw new Error('Allow "Nearby devices" (Bluetooth) for BilloMind to find printers.');
    if (!(await BmPrinter.isEnabled())) throw new Error('Turn on Bluetooth first.');
    const paired = Platform.OS === 'android' ? await BmPrinter.pairedDevices() : [];
    let ble: PrinterDevice[] = [];
    try { ble = await BmPrinter.scanBle(scanMs); } catch { /* scanning is optional */ }
    const seen = new Set(paired.map((d) => d.address));
    return [...paired, ...ble.filter((d) => !seen.has(d.address))];
  },

  async send(s: PrinterSettings, base64: string): Promise<void> {
    if (!BmPrinter) throw new Error('Bluetooth printing needs the BilloMind app build.');
    if (s.kind === 'none' || !s.address) throw new Error('Choose a Bluetooth printer in Printer settings.');
    if (!(await this.permit())) throw new Error('Allow "Nearby devices" (Bluetooth) for BilloMind.');
    if (s.kind === 'classic') await BmPrinter.printClassic(s.address, base64);
    else await BmPrinter.printBle(s.address, base64);
  },

  async printSale(sale: SaleDetail, s?: PrinterSettings, opts: { copy?: string } = {}): Promise<void> {
    const cfg = s ?? (await this.load());
    await this.send(cfg, receipt(sale, cfg.width, { upiId: cfg.upiQr ? sale.design?.upi_id : null, copy: opts.copy }).toBase64());
    if (cfg.kot && sale.kot) await this.send(cfg, kot(sale, cfg.width).toBase64());
  },

  async printLabels(p: { name: string; variant?: string; price: number; mrp: number | null; sku: string },
    code: { kind: 'ean13' | 'code128'; text: string }, copies: number, opts: LabelOptions): Promise<void> {
    const cfg = await this.load();
    await this.send(cfg, labels(p, code, copies, cfg.width, opts).toBase64());
  },

  async testPage(s: PrinterSettings, shop: string): Promise<void> {
    const { EscPos } = await import('./escpos');
    const p = new EscPos().align('center').bold(true).big(true).line('BilloMind').big(false).bold(false)
      .line(shop).line('Printer test - ' + (s.width === 48 ? '80 mm' : '58 mm')).align('left').line('-'.repeat(s.width))
      .line('123456789012345678901234567890123456789012345678'.slice(0, s.width)).line('If this line fits, the width is right.').cut();
    await this.send(s, p.toBase64());
  },
};
