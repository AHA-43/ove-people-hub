import { useMemo, useState } from 'react';
import { FileHeart, Paperclip, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { getWorkspaceOwnerId, useStore } from '@/lib/store';
import { uid, TODAY, addD } from '@/lib/engine';
import { change, guardDates, leaveDays } from '@/lib/hr';
import { toast } from 'sonner';
import { PageTitle, Bar, Sel, F, Inp, Grid, Modal } from '../ui';
import { Table, Exports, Edit, Remove, Submit } from './shared';
import { LeaveBalances } from './leave-balances';
import { InboxLink } from './pending-banner';

const BUCKET = 'emp-docs';
const MAX_BYTES = 10 * 1024 * 1024;
const docsTable = () => (supabase.from as any)('emp_documents');

function dates(from: string, to: string) {
  const n = leaveDays(from, to);
  return Array.from({ length: Math.max(0, n) }, (_, i) => addD(from, i));
}

function extractLeaveCode(l: any): string {
  const explicit = String(l.gsl_code || '').trim().toUpperCase();
  if (explicit) return explicit;
  const hay = `${l.note || ''} ${l.doc_name || ''}`;
  const m = hay.match(/\b((?:GSL|PSL|SL)\d{5,})\b/i);
  return m?.[1] ? m[1].toUpperCase() : '';
}

async function openAttachment(path: string) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 600);
  if (error || !data?.signedUrl) {
    toast.error('تعذّر فتح المرفق');
    return;
  }
  window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
}

export function Leave() {
  const s = useStore();
  const [draft, setDraft] = useState<any>(null);
  const [file, setFile] = useState<File | null>(null);
  const [year, setYear] = useState(TODAY.slice(0, 4));
  const [sickMonth, setSickMonth] = useState(TODAY.slice(0, 7));
  const [busy, setBusy] = useState(false);

  const list = s.leaves.filter((l: any) => l.from.slice(0, 4) === year);
  const active = s.emps.filter((e: any) => e.status !== 'inactive');

  const sickSummary = useMemo(() => {
    type SickRow = {
      empId: string;
      name: string;
      branch: string;
      count: number;
      days: number;
      codes: string[];
      missingCode: number;
    };
    const map = new Map<string, SickRow>();
    const sickLeaves = s.leaves.filter((l: any) => l.type === 'مرضية');
    const monthStart = `${sickMonth}-01`;
    const [yy, mm] = sickMonth.split('-').map(Number);
    const lastDay = yy && mm ? new Date(yy, mm, 0).getDate() : 31;
    const monthEnd = `${sickMonth}-${String(lastDay).padStart(2, '0')}`;

    for (const l of sickLeaves) {
      if (l.to < monthStart || l.from > monthEnd) continue;
      const overlapFrom = l.from < monthStart ? monthStart : l.from;
      const overlapTo = l.to > monthEnd ? monthEnd : l.to;
      const dCount = Math.max(0, leaveDays(overlapFrom, overlapTo));
      if (!dCount) continue;
      const emp = s.emps.find((e: any) => e.id === l.emp);
      const code = extractLeaveCode(l);
      const prev: SickRow = map.get(l.emp) || {
        empId: l.emp,
        name: emp?.name || l.emp,
        branch: emp?.branch || '—',
        count: 0,
        days: 0,
        codes: [],
        missingCode: 0,
      };
      prev.count += 1;
      prev.days += dCount;
      if (code) prev.codes.push(code);
      else prev.missingCode += 1;
      map.set(l.emp, prev);
    }
    return [...map.values()].sort((a, b) => b.days - a.days || b.count - a.count);
  }, [s.leaves, s.emps, sickMonth]);

  function closeModal() {
    setDraft(null);
    setFile(null);
  }

  return (
    <>
      <PageTitle sub="سجل الإجازات وأرصدتها وحصر السكليف الشهري. طلبات الموظفين الجديدة في صفحة «الطلبات».">الإجازات والسلف</PageTitle>
      <InboxLink />
      <Bar>
        <Inp aria-label="السنة" type="number" className="w-28" value={year} onChange={(e) => setYear(e.target.value)} />
        <Button
          disabled={!active.length}
          onClick={() => {
            setFile(null);
            setDraft({ id: uid(), emp: active[0]?.id, from: TODAY, to: TODAY, type: 'سنوية', note: '', gsl_code: '', doc_path: '', doc_name: '' });
          }}
        >
          <Plus />
          إضافة إجازة
        </Button>
        <Exports
          name="ove-leave"
          rows={[
            ['الموظف', 'من', 'إلى', 'النوع', 'الأيام', 'رقم السكليف / الرمز', 'المرفق'],
            ...list.map((l: any) => [
              s.emps.find((e: any) => e.id === l.emp)?.name,
              l.from,
              l.to,
              l.type,
              l.days,
              extractLeaveCode(l),
              l.doc_name || '',
            ]),
          ]}
        />
      </Bar>
      <div className="mt-4">
        <Table heads={['الموظف', 'من', 'إلى', 'النوع', 'الأيام', 'رقم السكليف / الرمز', 'المرفق', '']} empty={!list.length}>
          {list.map((l: any) => {
            const code = extractLeaveCode(l);
            return (
              <tr key={l.id}>
                <td>{s.emps.find((e: any) => e.id === l.emp)?.name}</td>
                <td>{l.from}</td>
                <td>{l.to}</td>
                <td>{l.type}</td>
                <td>{l.days}</td>
                <td dir="ltr" className="text-center">
                  {code ? (
                    <span className="inline-block rounded-full bg-sage/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-primary">
                      {code}
                    </span>
                  ) : l.type === 'مرضية' ? (
                    <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                      بدون رقم
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td>
                  {l.doc_path ? (
                    <Button type="button" size="sm" variant="outline" onClick={() => openAttachment(l.doc_path)}>
                      <Paperclip className="size-3.5" />
                      عرض
                    </Button>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td>
                  <Bar>
                    <Edit
                      onClick={() => {
                        setFile(null);
                        setDraft({ ...l, gsl_code: l.gsl_code || extractLeaveCode(l) });
                      }}
                    />
                    <Remove
                      onRemove={async () => {
                        if (!guardDates(dates(l.from, l.to))) return;
                        await change('حذف إجازة', l.from + ' — ' + l.to, () => {
                          s.leaves = s.leaves.filter((x: any) => x.id !== l.id);
                        });
                      }}
                    />
                  </Bar>
                </td>
              </tr>
            );
          })}
        </Table>
      </div>

      <section className="card-soft mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-bold text-primary">
            <FileHeart className="size-5" />
            حصر السكليف الشهري ({sickSummary.reduce((a, b) => a + b.count, 0)} تقرير · {sickSummary.reduce((a, b) => a + b.days, 0)} يوم)
          </h2>
          <div className="flex items-center gap-2">
            <Inp aria-label="شهر السكليف" type="month" className="w-40" value={sickMonth} onChange={(e) => setSickMonth(e.target.value)} />
            <Exports
              name={`ove-sick-${sickMonth}`}
              rows={[
                ['الموظف', 'الفرع', 'عدد تقارير السكليف', 'أيام المرضية', 'أرقام السكليف', 'بدون رقم GSL'],
                ...sickSummary.map((r) => [r.name, r.branch, r.count, r.days, r.codes.join(' | '), r.missingCode]),
              ]}
            />
          </div>
        </div>
        <Table
          heads={['الموظف', 'الفرع', 'عدد التقارير', 'مجموع الأيام', 'أرقام السكليف / صحة', 'ملاحظة']}
          empty={!sickSummary.length}
        >
          {sickSummary.map((r) => (
            <tr key={r.empId}>
              <td className="font-medium">{r.name}</td>
              <td>{r.branch}</td>
              <td>{r.count}</td>
              <td className="font-semibold text-primary">{r.days}</td>
              <td dir="ltr" className="text-center">
                {r.codes.length ? r.codes.join(' · ') : '—'}
              </td>
              <td>
                {r.missingCode > 0 ? (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                    {r.missingCode} بدون رقم GSL
                  </span>
                ) : (
                  <span className="rounded-full bg-sage/20 px-2 py-0.5 text-xs text-primary">مكتمل</span>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </section>

      <LeaveBalances />

      <Modal title="بيانات الإجازة" open={!!draft} onClose={closeModal}>
        {draft && (
          <form
            className="space-y-4"
            onSubmit={async (ev) => {
              ev.preventDefault();
              const n = leaveDays(draft.from, draft.to);
              if (n < 1) return;
              const old = s.leaves.find((l: any) => l.id === draft.id);
              if (!guardDates([...dates(draft.from, draft.to), ...(old ? dates(old.from, old.to) : [])])) return;
              if (s.leaves.some((l: any) => l.id !== draft.id && l.emp === draft.emp && l.from <= draft.to && l.to >= draft.from)) {
                toast.error('يوجد تداخل مع إجازة أخرى');
                return;
              }
              if (file && file.size > MAX_BYTES) {
                toast.error('الملف أكبر من 10 ميجا');
                return;
              }
              setBusy(true);
              const cleanCode = String(draft.gsl_code || '').trim().toUpperCase();
              let docPath = draft.doc_path || '';
              let docName = draft.doc_name || '';
              if (file) {
                try {
                  const { data: u } = await supabase.auth.getUser();
                  const ownerPrefix = getWorkspaceOwnerId() || u.user?.id;
                  const ext = file.type === 'application/pdf' ? 'pdf' : (file.name.split('.').pop() || 'jpg').toLowerCase().slice(0, 5);
                  const path = `${ownerPrefix}/${draft.emp}/other-${Date.now()}.${ext}`;
                  const up = await supabase.storage.from(BUCKET).upload(path, file, {
                    contentType: file.type || 'application/octet-stream',
                  });
                  if (up.error) throw up.error;
                  await docsTable().insert({
                    emp_id: draft.emp,
                    kind: 'other',
                    path,
                    file_name: file.name.slice(0, 200),
                    mime: file.type,
                    size: file.size,
                    doc_no: cleanCode || `إجازة-${draft.from}`,
                    expires_on: '',
                    status: 'approved',
                    source: 'hr',
                  });
                  docPath = path;
                  docName = file.name.slice(0, 200);
                } catch (err: any) {
                  setBusy(false);
                  toast.error(/mime|type/i.test(err?.message) ? 'نوع الملف غير مدعوم (صورة أو PDF)' : 'تعذّر رفع المرفق — لم يتم الحفظ');
                  return;
                }
              }
              const payload = { ...draft, days: n, gsl_code: cleanCode, doc_path: docPath, doc_name: docName };
              const ok = await change(
                'حفظ إجازة',
                `${s.emps.find((e: any) => e.id === draft.emp)?.name} · ${draft.from} — ${draft.to}`,
                () => {
                  s.leaves = s.leaves.filter((l: any) => l.id !== draft.id);
                  s.leaves.push(payload);
                },
              );
              setBusy(false);
              if (ok) closeModal();
            }}
          >
            <Grid>
              <F label="الموظف">
                <Sel value={draft.emp} onChange={(e) => setDraft({ ...draft, emp: e.target.value })} options={active.map((e: any) => [e.id, e.name])} />
              </F>
              <F label="النوع">
                <Sel
                  value={draft.type}
                  onChange={(e) => setDraft({ ...draft, type: e.target.value })}
                  options={['سنوية', 'مرضية', 'استئذان / خروج مبكر', 'مشهد مراجعة (غير مرضية)', 'بدون راتب', 'أخرى']}
                />
              </F>
              <F label="من">
                <Inp required type="date" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
              </F>
              <F label="إلى">
                <Inp required type="date" min={draft.from} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
              </F>
              <F label={draft.type === 'مرضية' ? 'رقم السكليف / صحة (GSL — اختياري)' : 'رمز المستند (اختياري)'}>
                <Inp
                  dir="ltr"
                  placeholder="GSL26121663987"
                  value={draft.gsl_code || ''}
                  onChange={(e) => setDraft({ ...draft, gsl_code: e.target.value })}
                />
              </F>
              <F label="ملاحظات">
                <Inp
                  placeholder="سبب الإجازة أو الاستئذان"
                  value={draft.note || ''}
                  onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                />
              </F>
              <F label="مستند / مرفق الإجازة (اختياري)">
                <div className="space-y-2">
                  <Inp
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      if (f && f.size > MAX_BYTES) {
                        toast.error('الملف أكبر من 10 ميجا');
                        e.target.value = '';
                        return;
                      }
                      setFile(f);
                    }}
                  />
                  {file ? (
                    <div className="flex items-center justify-between rounded-md bg-sage/15 px-2 py-1 text-xs text-primary">
                      <span className="truncate">{file.name}</span>
                      <button type="button" aria-label="إزالة الملف" onClick={() => setFile(null)} className="ms-2 text-destructive">
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ) : draft.doc_path ? (
                    <div className="flex items-center justify-between rounded-md bg-muted px-2 py-1 text-xs">
                      <button type="button" onClick={() => openAttachment(draft.doc_path)} className="flex items-center gap-1 truncate text-primary underline">
                        <Paperclip className="size-3" />
                        {draft.doc_name || 'عرض المرفق الحالي'}
                      </button>
                      <button
                        type="button"
                        aria-label="إزالة المرفق"
                        onClick={() => setDraft({ ...draft, doc_path: '', doc_name: '' })}
                        className="ms-2 text-destructive"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-muted-foreground">اختياري — صورة أو PDF (حد أقصى 10 ميجا).</p>
                  )}
                </div>
              </F>
            </Grid>
            {draft.type === 'مرضية' && (
              <p className="rounded-lg bg-sage/15 px-3 py-2 text-xs text-primary">
                تنبيه: الإجازة المرضية المعتمدة تتطلب رقم تقرير رسمي من منصة صحة (يبدأ بـ GSL). «مشهد المراجعة» لا يُحسب إجازة مرضية.
              </p>
            )}
            <p className="text-sm text-muted-foreground">{leaveDays(draft.from, draft.to)} يوم</p>
            <Submit busy={busy} />
          </form>
        )}
      </Modal>
    </>
  );
}
