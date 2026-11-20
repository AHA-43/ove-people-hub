import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Download, FileSpreadsheet, Pencil, Trash2 } from 'lucide-react';
import { Bar, Empty, Modal } from '../ui';
import { exportRows } from '@/lib/hr';
export function Table({ heads, children, empty }: { heads: string[]; children: ReactNode; empty?: boolean }) {
  return empty ? <Empty>لا توجد سجلات</Empty> : <div className="overflow-x-auto"><table className="tbl"><thead><tr>{heads.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}
export function Exports({ name, rows }: { name: string; rows: any[][] }) {
  return <Bar><Button variant="outline" onClick={() => exportRows(name, rows)}><Download />CSV</Button><Button variant="outline" onClick={() => exportRows(name, rows, true)}><FileSpreadsheet />Excel</Button></Bar>;
}
export function Edit({ onClick }: { onClick: () => void }) { return <Button size="icon" variant="ghost" title="تعديل" aria-label="تعديل" onClick={onClick}><Pencil /></Button>; }
export function Remove({ onRemove }: { onRemove: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  return <><Button size="icon" variant="ghost" aria-label="حذف" title="حذف" onClick={() => setOpen(true)}><Trash2 /></Button><Modal title="تأكيد الحذف" open={open} onClose={() => setOpen(false)}><p>هل تريد حذف هذا السجل؟</p><Button disabled={busy} variant="destructive" onClick={async () => { setBusy(true); try { await onRemove(); setOpen(false); } finally { setBusy(false); } }}>حذف السجل</Button></Modal></>;
}
export function Submit({ busy }: { busy: boolean }) { return <Button disabled={busy} type="submit">{busy ? 'جاري الحفظ…' : 'حفظ'}</Button>; }
