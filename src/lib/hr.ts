import { S, csv, diffDays, logA } from './engine';
import { save, loadAll } from './store';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { downloadFile } from '@/components/ove/ui';

export function unlockedDates(state: { closed: Record<string, unknown> }, dates: string[]) {
  return dates.every(d => !state.closed[d.slice(0, 7)]);
}
export function summarize(rows: any[]) {
  const sums: Record<string, any> = {};
  rows.forEach(r => {
    const x = sums[r.e.id] ||= { e: r.e, days: 0, absent: 0, presence: 0, work: 0, lateDays: 0, late: 0, over: 0, earlyDays: 0, early: 0, exceptions: 0 };
    if (r.absent) { if (r.needs) x.absent++; } else x.days++;
    x.presence += r.presence || 0; x.work += r.work || 0;
    x.lateDays += r.late > 0 ? 1 : 0; x.late += r.late || 0; x.over += r.over || 0;
    x.earlyDays += r.early > 0 ? 1 : 0; x.early += r.early || 0; x.exceptions += r.needs ? 1 : 0;
  });
  return Object.values(sums);
}
export function leaveDays(from: string, to: string) { return diffDays(to, from) + 1; }
export function healthAlert(e: any, days: number) { return !e.hcEnd || days <= 60; }
export function iqamaAlert(e: any, days: number) { return !e.iqEnd || days <= 90; }
export function guardDates(dates: string[]) {
  if (unlockedDates(S, dates)) return true;
  toast.error('الشهر مقفل. أعد فتحه من الحضور أولاً.'); return false;
}
export async function change(action: string, detail: string, mutate: () => void) {
  try { mutate(); logA(action, detail); await save(); toast.success('تم الحفظ'); return true; }
  catch { toast.error('تعذّر الحفظ. أُعيد تحميل آخر بيانات محفوظة.'); await loadAll().catch(() => {}); return false; }
}
export function exportRows(name: string, rows: any[][], excel = false) {
  if (!excel) return downloadFile(name + '.csv', csv(rows), 'text/csv;charset=utf-8');
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'OVE');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  downloadFile(name + '.xlsx', out, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
