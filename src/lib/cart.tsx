import * as Crypto from 'expo-crypto';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { api } from './api';
import { lineAmount } from './money';
import type { ProductRow, Totals } from './types';
import { playAddSound } from './sound';

export type CartLine = { product: ProductRow; quantity: string; note?: string };
export type CartCustomer = { name: string; phone: string; gstin: string; state: string };

type CartState = {
  lines: CartLine[];
  discount: number;
  customer: CartCustomer;
  orderType: string;
  table: string;
  totals: Totals | null;
  estimate: number;
  previewing: boolean;
  clientUuid: string;
  add: (p: ProductRow, quantity?: number) => void;
  setQty: (productId: number, quantity: string) => void;
  remove: (productId: number) => void;
  setDiscount: (paise: number) => void;
  setCustomer: (c: Partial<CartCustomer>) => void;
  setOrderType: (t: string) => void;
  setTable: (t: string) => void;
  clear: () => void;
  payload: () => Record<string, unknown>;
};

const Ctx = createContext<CartState | null>(null);
const EMPTY: CartCustomer = { name: '', phone: '', gstin: '', state: '' };

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [discount, setDiscountState] = useState(0);
  const [customer, setCustomerState] = useState<CartCustomer>(EMPTY);
  const [orderType, setOrderType] = useState('counter');
  const [table, setTable] = useState('');
  const [totals, setTotals] = useState<Totals | null>(null);
  const [previewing, setPreviewing] = useState(false);
  // One id per bill, so a retried checkout after a dropped connection never makes two bills.
  const [clientUuid, setClientUuid] = useState(() => Crypto.randomUUID());
  const seq = useRef(0);

  const add = useCallback((p: ProductRow, quantity = 1) => {
    playAddSound();
    setLines((ls) => {
      const i = ls.findIndex((l) => l.product.id === p.id);
      if (i >= 0) {
        const next = [...ls];
        next[i] = { ...next[i], quantity: String(Math.round((parseFloat(next[i].quantity) + quantity) * 1000) / 1000) };
        return next;
      }
      return [...ls, { product: p, quantity: String(quantity) }];
    });
  }, []);
  const setQty = useCallback((id: number, quantity: string) => setLines((ls) => ls.map((l) => (l.product.id === id ? { ...l, quantity } : l))), []);
  const remove = useCallback((id: number) => setLines((ls) => ls.filter((l) => l.product.id !== id)), []);
  const clear = useCallback(() => {
    setLines([]); setDiscountState(0); setCustomerState(EMPTY); setTable(''); setTotals(null); setClientUuid(Crypto.randomUUID());
  }, []);

  const valid = lines.filter((l) => parseFloat(l.quantity) > 0);
  const payload = useCallback(() => ({
    lines: valid.map((l) => ({ product_id: l.product.id, quantity: l.quantity, ...(l.note ? { note: l.note } : {}) })),
    discount,
    order_type: orderType,
    table_label: table || undefined,
    customer_name: customer.name || undefined,
    customer_phone: customer.phone.replace(/\D/g, '') || undefined,
    customer_gstin: customer.gstin.trim().toUpperCase() || undefined,
    customer_state: customer.state || undefined,
  }), [valid, discount, orderType, table, customer]);

  // Exact GST and totals from the server (same code that saves the bill), shortly after each change.
  useEffect(() => {
    if (valid.length === 0) return;
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      setPreviewing(true);
      try {
        const r = await api.post<{ totals: Totals }>('/mobile/pos/preview', payload());
        if (mine === seq.current) setTotals(r.totals);
      } catch { /* keep the estimate; checkout shows any problem */ } finally {
        if (mine === seq.current) setPreviewing(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [payload, valid.length]);

  const estimate = Math.max(0, valid.reduce((s, l) => s + lineAmount(l.product.price, l.quantity), 0) - discount);

  // An empty cart has no totals, whatever the last preview said.
  const shownTotals = valid.length ? totals : null;

  const value = useMemo<CartState>(() => ({
    lines, discount, customer, orderType, table, totals: shownTotals, estimate, previewing, clientUuid,
    add, setQty, remove, clear, payload, setOrderType, setTable,
    setDiscount: (p) => setDiscountState(Math.max(0, p)),
    setCustomer: (c) => setCustomerState((x) => ({ ...x, ...c })),
  }), [lines, discount, customer, orderType, table, shownTotals, estimate, previewing, clientUuid, add, setQty, remove, clear, payload]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart(): CartState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCart outside CartProvider');
  return v;
}
