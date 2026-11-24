import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronDown, Download, FileSpreadsheet, FileText, Pencil, Trash2 } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Empty, Modal } from '../ui';
import { exportRows } from '@/lib/hr';
/** Shared table. On a phone (cards, the default) every row becomes a card: each cell is labelled with its column
 *  heading, and a column with an empty heading (action buttons) becomes a row of large buttons. */
export function Table({ heads, children, empty, cards = true }: { heads: string[]; children: ReactNode; empty?: boolean; cards?: boolean | 'always' }) {
  const ref = useRef<HTMLTableElement>(null);
  useLayoutEffect(() => {
    const t = ref.current;
    if (!t || !cards) return;
    const label = () => t.querySelectorAll('tbody > tr').forEach((tr) => {
      let i = 0;
      for (const td of Array.from(tr.children) as HTMLElement[]) {
        const span = +(td.getAttribute('colspan') || 1);
        const h = heads[i] ?? '';
        if (td.getAttribute('data-label') !== h) td.setAttribute('data-label', h);
        i += span;
      }
    });
    label();
    const mo = new MutationObserver(label);
    mo.observe(t, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [heads, cards]);
  if (empty) return <Empty>لا توجد سجلات</Empty>;
  return <div className="overflow-x-auto"><table ref={ref} className={cards === 'always' ? 'tbl tbl-cards tbl-cards-always' : cards ? 'tbl tbl-cards' : 'tbl'}><thead><tr>{heads.map((h, i) => <th key={h + i}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}
/** One "Export" button with Excel / CSV inside (keeps toolbars short, especially on a phone). */
export function Exports({ name, rows, pdf, pdfLabel = 'PDF', pdfBusy }: { name: string; rows: any[][]; pdf?: () => unknown; pdfLabel?: string; pdfBusy?: boolean }) {
  return (
    <DropdownMenu dir="rtl">
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={pdfBusy}><Download />{pdfBusy ? 'جاري التجهيز…' : 'تصدير'}<ChevronDown className="opacity-60" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {pdf ? <DropdownMenuItem onSelect={() => { void pdf(); }}><FileText />{pdfLabel}</DropdownMenuItem> : null}
        <DropdownMenuItem onSelect={() => exportRows(name, rows, true)}><FileSpreadsheet />Excel</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => exportRows(name, rows)}><Download />CSV</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
export function Edit({ onClick }: { onClick: () => void }) { return <Button size="icon" variant="ghost" title="تعديل" aria-label="تعديل" onClick={onClick}><Pencil /></Button>; }
export function Remove({ onRemove }: { onRemove: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  return <><Button size="icon" variant="ghost" aria-label="حذف" title="حذف" onClick={() => setOpen(true)}><Trash2 /></Button><Modal title="تأكيد الحذف" open={open} onClose={() => setOpen(false)}><p>هل تريد حذف هذا السجل؟</p><Button disabled={busy} variant="destructive" onClick={async () => { setBusy(true); try { await onRemove(); setOpen(false); } finally { setBusy(false); } }}>حذف السجل</Button></Modal></>;
}
export function Submit({ busy }: { busy: boolean }) { return <Button disabled={busy} type="submit">{busy ? 'جاري الحفظ…' : 'حفظ'}</Button>; }
