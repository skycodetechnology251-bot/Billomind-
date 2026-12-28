export type Lead = {
  id: number; name: string; phone: string | null; need: string | null; site: string | null; source: string; source_label: string;
  status: 'new' | 'follow_up' | 'quoted' | 'won' | 'lost'; status_label: string; value: number; follow_up_on: string | null; days: number | null;
  due: boolean; last_contact_at: string | null; created_at: string | null; log?: { at: string; by: string; text: string }[];
};
export type LeadList = {
  leads: Lead[]; counts: Record<string, number>; summary: { due: number; active: number; pipeline: number; won_month: number };
  statuses: Record<string, string>; sources: Record<string, string>;
};

/** "Call back today", "Late by 2 days", "Follow up 3 Jan". */
export function followUpText(l: Pick<Lead, 'days' | 'follow_up_on' | 'status'>): string | null {
  if (l.days === null || !l.follow_up_on || l.status === 'won' || l.status === 'lost') return null;
  if (l.days < 0) return `Late by ${-l.days} ${l.days === -1 ? 'day' : 'days'}`;
  if (l.days === 0) return 'Call back today';
  if (l.days === 1) return 'Follow up tomorrow';
  return `Follow up ${new Date(l.follow_up_on).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
}

/** yyyy-mm-dd, n days from today. */
export function inDays(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const STATUS_TONE: Record<string, 'neutral' | 'good' | 'warn' | 'bad' | 'brand'> = { new: 'brand', follow_up: 'warn', quoted: 'neutral', won: 'good', lost: 'bad' };
