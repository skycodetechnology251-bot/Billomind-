/** A Bluetooth printer the phone knows (paired, Classic) or found (BLE scan). */
export type PrinterDevice = {
  name: string;
  /** MAC address on Android; peripheral identifier (UUID) on iOS. */
  address: string;
  kind: 'classic' | 'ble';
  rssi?: number | null;
};
