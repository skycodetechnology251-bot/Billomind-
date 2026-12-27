/**
 * Phone notifications for reminders (own reminders, quotation follow-ups, GST dates, the plan, customer dues):
 * each one at 9 in the morning on the day its notice starts. Rescheduled whenever the list is loaded; only ours are touched.
 */
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { rupees } from '@/lib/money';
import type { ReminderItem } from '@/lib/types';

const PREFIX = 'bm-reminder-';
const CHANNEL = 'reminders';
const supported = Platform.OS !== 'web';

Notifications.setNotificationHandler?.({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function alertsAllowed(): Promise<boolean> {
  if (!supported) return false;
  try { return (await Notifications.getPermissionsAsync()).granted; } catch { return false; }
}

export async function askForAlerts(): Promise<boolean> {
  if (!supported) return false;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: 6 /* AndroidImportance.HIGH */ });
    }
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch { return false; }
}

/** When to ring for an item: 9:00 on (date − notice days), or the next 9:00 if that has passed and the item is not over. */
function when(item: ReminderItem, now: Date): Date | null {
  const [y, m, d] = item.date.split('-').map(Number);
  const due = new Date(y, m - 1, d, 9, 0, 0);
  const start = new Date(due); start.setDate(start.getDate() - Math.max(0, item.notice || 0));
  if (start > now) return start;
  const next = new Date(now); next.setHours(9, 0, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  // Late items ring once more the next morning; upcoming ones up to their day.
  return item.state === 'overdue' || next <= due ? next : null;
}

export async function scheduleReminders(items: ReminderItem[]): Promise<number> {
  if (!supported || !(await alertsAllowed())) return 0;
  try {
    for (const n of await Notifications.getAllScheduledNotificationsAsync()) {
      if (n.identifier.startsWith(PREFIX)) await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
    const now = new Date();
    let count = 0;
    for (const item of items.slice(0, 40)) {
      const at = when(item, now);
      if (!at) continue;
      const body = item.state === 'overdue' ? `Late since ${item.date}` : item.days === 0 ? 'Due today' : `Due ${item.date}`;
      await Notifications.scheduleNotificationAsync({
        identifier: PREFIX + item.key,
        content: { title: item.title, body: body + (item.amount ? ` · ${rupees(item.amount)}` : ''), data: { url: item.kind === 'dues' ? '/dues' : '/reminders' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, ...(Platform.OS === 'android' ? { channelId: CHANNEL } : {}) },
      });
      count++;
    }
    return count;
  } catch { return 0; }
}

/** Tapping a reminder opens Reminders (or Customer dues). */
export function useReminderTaps() {
  useEffect(() => {
    if (!supported) return;
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const url = r.notification.request.content.data?.url;
      if (url === '/dues' || url === '/reminders') router.push(url);
    });
    return () => sub.remove();
  }, []);
}
