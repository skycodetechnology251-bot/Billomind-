/** Shared pieces of the Quotations, Proforma and Invoices screens. */
import { Platform } from 'react-native';

export type DocKind = 'invoice' | 'quotation' | 'proforma';
export type DocState = 'draft' | 'unpaid' | 'due_soon' | 'overdue' | 'paid' | 'sent' | 'accepted' | 'declined' | 'cancelled';
export type DocRow = {
  id: number; kind: DocKind; label: string; number: string; status: string; status_label: string; state: DocState;
  client: string | null; subject: string | null; issue_date: string | null; due_date: string | null; total: number; balance: number;
};

/** Numbers and codes in a fixed-width font, like on a printed bill. */
export const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Menlo, monospace' });

export const KIND_LABEL: Record<DocKind, string> = { invoice: 'Invoice', quotation: 'Quotation', proforma: 'Proforma' };

/** The status pill: words and colours (soft background, strong text). */
export function pill(state: DocState, dueDate: string | null): { text: string; bg: string; fg: string } {
  const due = dueDate ? new Date(dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
  switch (state) {
    case 'paid': return { text: 'Paid', bg: '#D6F5EB', fg: '#054736' };
    case 'overdue': return { text: 'Overdue', bg: '#FFDAD6', fg: '#93000A' };
    case 'due_soon': return { text: due ? `Due ${due}` : 'Due soon', bg: '#FEF3C7', fg: '#78350F' };
    case 'unpaid': return { text: due ? `Due ${due}` : 'Unpaid', bg: '#E8EEFF', fg: '#2C4DB8' };
    case 'sent': return { text: 'Sent', bg: '#E8EEFF', fg: '#2C4DB8' };
    case 'accepted': return { text: 'Accepted', bg: '#D6F5EB', fg: '#054736' };
    case 'declined': return { text: 'Declined', bg: '#FFDAD6', fg: '#93000A' };
    case 'cancelled': return { text: 'Cancelled', bg: '#F9DCDA', fg: '#5B403F' };
    default: return { text: 'Draft', bg: '#FFE9E8', fg: '#5B403F' };
  }
}

export function day(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}
