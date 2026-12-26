import React, { useEffect, useState } from 'react';
import { Platform, Switch, View } from 'react-native';

import { Button, Chip, Glass, Row, Screen, Section, T , WEB_SWITCH } from '@/components/ui';
import type { PrinterDevice } from '../../modules/bm-printer';
import { useAuth } from '@/lib/auth';
import { DEFAULT_PRINTER, printer, type PrinterSettings } from '@/lib/printer';

export default function Printer() {
  const { colors, boot } = useAuth();
  const [s, setS] = useState<PrinterSettings>(DEFAULT_PRINTER);
  const [devices, setDevices] = useState<PrinterDevice[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const native = printer.available();

  useEffect(() => { printer.load().then(setS); }, []);
  const update = async (patch: Partial<PrinterSettings>) => {
    const next = { ...s, ...patch };
    setS(next);
    await printer.save(next);
  };

  const find = async () => {
    setBusy('find');
    setMsg(null);
    try {
      const list = await printer.devices();
      setDevices(list);
      if (!list.length) setMsg({ ok: false, text: Platform.OS === 'android' ? 'No printers found. Pair the printer in the phone\'s Bluetooth settings (PIN is often 0000 or 1234), then search again.' : 'No BLE printers found nearby. Switch the printer on.' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  const test = async () => {
    setBusy('test');
    setMsg(null);
    try {
      await printer.testPage(s, boot?.business.name ?? 'BilloMind');
      setMsg({ ok: true, text: 'Test page sent.' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <View style={{ height: 90 }} />
      {!native ? (
        <Glass style={{ borderColor: colors.warn }}>
          <T weight="700">Bluetooth printing needs the BilloMind app</T>
          <T muted size={13} style={{ marginTop: 4 }}>
            {Platform.OS === 'web' ? 'This browser preview can share bills as PDF and print with the system dialog.' : 'This build has no Bluetooth printing (Expo Go). Install the BilloMind APK / app build.'}
          </T>
        </Glass>
      ) : null}

      <Glass>
        <T weight="700" style={{ marginBottom: 4 }}>Printer</T>
        <T muted size={13}>{s.kind === 'none' ? 'None — bills are shared as PDF or printed with the phone.' : `${s.name} (${s.kind === 'classic' ? 'Bluetooth' : 'Bluetooth LE'})`}</T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          <Button title="Find printers" icon="bluetooth-outline" style={{ flex: 1 }} busy={busy === 'find'} onPress={find} disabled={!native} />
          {s.kind !== 'none' ? <Button title="Forget" kind="ghost" style={{ flex: 1 }} onPress={() => update({ kind: 'none', address: '', name: '' })} /> : null}
        </View>
        {devices?.length ? (
          <View style={{ marginTop: 8 }}>
            {devices.map((d) => (
              <Row key={d.address} icon={d.kind === 'ble' ? 'radio-outline' : 'print-outline'} title={d.name} subtitle={`${d.kind === 'ble' ? 'Bluetooth LE' : 'Paired'} · ${d.address}`}
                right={s.address === d.address ? <T color={colors.good} weight="700">✓</T> : null}
                onPress={() => update({ kind: d.kind, address: d.address, name: d.name })} />
            ))}
          </View>
        ) : null}
      </Glass>

      <Section title="Paper">
        <Glass>
          <View style={{ flexDirection: 'row' }}>
            <Chip label="58 mm (2 inch)" active={s.width === 32} onPress={() => update({ width: 32 })} />
            <Chip label="80 mm (3 inch)" active={s.width === 48} onPress={() => update({ width: 48 })} />
          </View>
          <Toggle label="Print as soon as the bill is saved" value={s.autoPrint} onChange={(v) => update({ autoPrint: v })} />
          {boot?.features.cafe ? <Toggle label="Also print the kitchen ticket (KOT)" value={s.kot} onChange={(v) => update({ kot: v })} /> : null}
          <Toggle label="UPI QR on the receipt" value={s.upiQr} onChange={(v) => update({ upiQr: v })} />
          {s.upiQr && !boot?.invoice.upi_id ? <T size={12} muted>Add your UPI ID on the website (Settings → Invoice design) to print the QR.</T> : null}
          <Button title="Print a test page" kind="ghost" icon="document-outline" onPress={test} busy={busy === 'test'} disabled={!native || s.kind === 'none'} style={{ marginTop: 8 }} />
        </Glass>
      </Section>
      {msg ? <T weight="600" color={msg.ok ? colors.good : colors.danger}>{msg.text}</T> : null}
      <T muted size={12} style={{ marginTop: 12 }}>
        Works with ESC/POS receipt printers: most 58 mm and 80 mm Bluetooth printers (Android), and Bluetooth LE printers (Android and iPhone).
      </T>
    </Screen>
  );

  function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 6 }}>
        <T style={{ flex: 1 }}>{label}</T>
        <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.brand, false: colors.track }} thumbColor="#ffffff" {...WEB_SWITCH} ios_backgroundColor="#d4d4d8" accessibilityLabel={label} />
      </View>
    );
  }
}
