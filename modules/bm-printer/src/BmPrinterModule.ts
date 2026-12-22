import { NativeModule, requireOptionalNativeModule } from 'expo';

import type { PrinterDevice } from './BmPrinter.types';

declare class BmPrinterModule extends NativeModule {
  /** Whether Bluetooth is switched on. */
  isEnabled(): Promise<boolean>;
  /** Printers paired in the phone's Bluetooth settings (Android, Classic). */
  pairedDevices(): Promise<PrinterDevice[]>;
  /** Looks for BLE printers for timeoutMs milliseconds. */
  scanBle(timeoutMs: number): Promise<PrinterDevice[]>;
  /** Sends raw ESC/POS bytes (base64) to a Classic (SPP) printer. Android only. */
  printClassic(address: string, base64: string): Promise<void>;
  /** Sends raw ESC/POS bytes (base64) to a BLE printer. */
  printBle(address: string, base64: string): Promise<void>;
}

// Optional: Expo Go and other builds without the native code get null instead of a crash.
export default requireOptionalNativeModule<BmPrinterModule>('BmPrinter');
