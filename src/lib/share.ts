import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';

import { invoiceHtml } from './invoiceHtml';
import { rupees } from './money';
import type { SaleDetail } from './types';

/** 10-digit Indian mobile → 91XXXXXXXXXX for wa.me; anything else as typed (digits only). */
export function waNumber(phone: string | null | undefined): string {
  const d = (phone ?? '').replace(/\D/g, '');
  if (d.length === 10) return '91' + d;
  if (d.length === 11 && d.startsWith('0')) return '91' + d.slice(1);
  return d;
}

export function billMessage(sale: SaleDetail): string {
  const inv = sale.invoice;
  return [
    `Thank you for shopping at ${inv.seller.name}!`,
    `Bill ${inv.number}: ${rupees(inv.totals.total)}`,
    `View / download: ${sale.share_url}`,
  ].join('\n');
}

/** Opens WhatsApp with the bill link, to the customer's number when there is one. */
export async function shareOnWhatsApp(sale: SaleDetail, phone?: string | null): Promise<void> {
  const to = waNumber(phone ?? sale.phone);
  const url = `https://wa.me/${to}?text=${encodeURIComponent(billMessage(sale))}`;
  await Linking.openURL(url);
}

/** Makes a PDF of the bill and opens the share sheet (WhatsApp, Gmail, Drive…). */
export async function sharePdf(sale: SaleDetail, brand?: string): Promise<void> {
  if (Platform.OS === 'web') {
    await Linking.openURL(sale.share_url);
    return;
  }
  const { uri } = await Print.printToFileAsync({ html: invoiceHtml(sale, { brand }) });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Share bill ' + sale.number });
  } else {
    await Print.printAsync({ uri });
  }
}

/** The phone's own print screen (Wi-Fi / office printers, or "Save as PDF"). */
export async function systemPrint(sale: SaleDetail, brand?: string, thermal = false): Promise<void> {
  await Print.printAsync({ html: invoiceHtml(sale, { brand, thermal }) });
}
