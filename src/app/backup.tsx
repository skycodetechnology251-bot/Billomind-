import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import React, { useState } from 'react';
import { Platform, View } from 'react-native';

import { Button, Glass, Screen, Section, T, Toggle } from '@/components/ui';
import { api, ApiError, downloadTarget } from '@/lib/api';
import { useAuth } from '@/lib/auth';

type Msg = { ok: boolean; text: string } | null;
const MIME = 'application/octet-stream';

/**
 * Backups the owner keeps: on this phone (a folder they pick), or in their own Google Drive (through Android's share
 * sheet: "Save to Drive"). The .bmbackup file is sealed by the BilloMind server; only BilloMind can open and restore it.
 */
export default function Backup() {
  const { colors, reload } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [sure, setSure] = useState(false);
  const web = Platform.OS === 'web';

  const fail = (e: unknown) => setMsg({ ok: false, text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : e instanceof Error ? e.message : String(e) });

  /** Makes the backup on the server and brings it to the phone's cache. */
  const fetchBackup = async (): Promise<File> => {
    const { url, headers } = downloadTarget('/mobile/backup');
    const dir = new Directory(Paths.cache, 'backups');
    if (!dir.exists) dir.create();
    const f = await File.downloadFileAsync(url, dir, { headers, idempotent: true });
    if (f.size < 50) throw new Error('The backup did not download. Check the connection and try again.');
    return f;
  };

  const run = async (key: string, fn: () => Promise<string | null>) => {
    setBusy(key); setMsg(null);
    try { const t = await fn(); if (t) setMsg({ ok: true, text: t }); } catch (e) { fail(e); } finally { setBusy(null); }
  };

  const toPhone = () => run('phone', async () => {
    const f = await fetchBackup();
    const folder = await Directory.pickDirectoryAsync();
    const out = folder.createFile(f.name, MIME);
    await out.write(await f.bytes());
    f.delete();
    return `Saved ${f.name} in the folder you chose on this phone.`;
  });

  const toDrive = () => run('drive', async () => {
    const f = await fetchBackup();
    if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this phone.');
    await Sharing.shareAsync(f.uri, { mimeType: MIME, dialogTitle: 'Save the BilloMind backup', UTI: 'public.data' });
    return 'Choose “Save to Drive” (or any app) to keep the backup in your Google Drive.';
  });

  const restore = () => run('restore', async () => {
    const picked = await File.pickFileAsync({ mimeTypes: '*/*', multipleFiles: false });
    const file = picked.result;
    if (!file) return null;
    if (!file.name.endsWith('.bmbackup')) throw new Error('Choose a BilloMind backup file (it ends in .bmbackup).');
    const fd = new FormData();
    fd.append('file', { uri: file.uri, name: file.name, type: MIME } as unknown as Blob);
    fd.append('confirm', '1');
    const r = await api.post<{ message: string }>('/mobile/backup/restore', fd);
    setSure(false);
    await reload();
    return r.message;
  });

  return (
    <Screen>
      <Glass>
        <T weight="700">Your own backup</T>
        <T size={13} muted style={{ marginTop: 4 }}>Products, stock, bills, customers, quotations, reminders and settings, in one .bmbackup file. It is sealed: only BilloMind can open and restore it, so it is safe to keep on your phone or in your Google Drive.</T>
      </Glass>
      {msg ? <T weight="600" color={msg.ok ? colors.good : colors.danger} style={{ marginBottom: 10 }}>{msg.text}</T> : null}
      {web ? <T muted>Backups are made from the BilloMind app on your phone, or on the website (Backup in the menu).</T> : (
        <>
          <Section title="Make a backup">
            <Glass>
              <Button title="Save to Google Drive" icon="share-outline" busy={busy === 'drive'} onPress={toDrive} />
              <T size={12} muted style={{ marginTop: 6, marginBottom: 12 }}>Opens the share sheet: pick “Save to Drive” and your Google account.</T>
              <Button title="Save on this phone" kind="ghost" icon="download-outline" busy={busy === 'phone'} onPress={toPhone} />
              <T size={12} muted style={{ marginTop: 6 }}>Choose a folder, for example Download or Documents.</T>
            </Glass>
          </Section>
          <Section title="Restore">
            <Glass>
              <T size={13} muted style={{ marginBottom: 8 }}>Your business goes back to how it was when the backup was made; bills made after it are removed. A copy of how things are now is kept on the server first.</T>
              <Toggle label="I understand" hint="Everything goes back to the backup" value={sure} onChange={setSure} />
              <View style={{ marginTop: 8 }}>
                <Button title="Choose backup file and restore" kind="danger" icon="refresh-outline" disabled={!sure} busy={busy === 'restore'} onPress={restore} />
              </View>
            </Glass>
          </Section>
        </>
      )}
    </Screen>
  );
}
