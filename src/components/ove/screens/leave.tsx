import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useStore } from '@/lib/store';
import { uid, TODAY, addD } from '@/lib/engine';
import { change, guardDates, leaveDays } from '@/lib/hr';
import { toast } from 'sonner';
import { PageTitle, Bar, Sel, F, Inp, Grid, Modal } from '../ui';
import { Table, Exports, Edit, Remove, Submit } from './shared';
import { LeaveRequests } from './leave-requests';
import { AdvanceRequests } from './advance-requests';
import { LeaveBalances } from './leave-balances';
import { PendingDocs } from './docs-archive';
import { LetterRequests, PermissionRequests, PunchRequests } from './emp-requests';
function dates(from: string,to: string) { const n = leaveDays(from,to); return Array.from({length:Math.max(0,n)},(_,i) => addD(from,i)); }
export function Leave() {
  const s = useStore(); const [draft,setDraft] = useState<any>(null); const [year,setYear] = useState(TODAY.slice(0,4)); const [busy,setBusy] = useState(false);
  const list = s.leaves.filter((l: any) => l.from.slice(0,4) === year); const active = s.emps.filter((e: any) => e.status !== 'inactive');
  return <><PageTitle>الإجازات والسلف</PageTitle><PendingDocs /><PunchRequests /><LeaveRequests /><PermissionRequests /><LetterRequests /><AdvanceRequests /><Bar><Inp aria-label="السنة" type="number" className="w-28" value={year} onChange={e => setYear(e.target.value)} /><Button disabled={!active.length} onClick={() => setDraft({id:uid(),emp:active[0]?.id,from:TODAY,to:TODAY,type:'سنوية',note:''})}><Plus />إضافة إجازة</Button><Exports name="ove-leave" rows={[[ 'الموظف','من','إلى','النوع','الأيام' ],...list.map((l: any) => [s.emps.find((e: any) => e.id===l.emp)?.name,l.from,l.to,l.type,l.days])]} /></Bar><div className="mt-4"><Table heads={['الموظف','من','إلى','النوع','الأيام','']} empty={!list.length}>{list.map((l: any) => <tr key={l.id}><td>{s.emps.find((e: any) => e.id===l.emp)?.name}</td><td>{l.from}</td><td>{l.to}</td><td>{l.type}</td><td>{l.days}</td><td><Bar><Edit onClick={() => setDraft({...l})} /><Remove onRemove={async () => { if (!guardDates(dates(l.from,l.to))) return; await change('حذف إجازة',l.from+' — '+l.to,() => { s.leaves=s.leaves.filter((x: any) => x.id!==l.id); }); }} /></Bar></td></tr>)}</Table></div><LeaveBalances />
  <Modal title="بيانات الإجازة" open={!!draft} onClose={() => setDraft(null)}>{draft && <form className="space-y-4" onSubmit={async ev => { ev.preventDefault(); const n=leaveDays(draft.from,draft.to); if(n<1) return; const old=s.leaves.find((l: any) => l.id===draft.id); if(!guardDates([...dates(draft.from,draft.to),...(old ? dates(old.from,old.to) : [])])) return; if(s.leaves.some((l: any) => l.id!==draft.id && l.emp===draft.emp && l.from<=draft.to && l.to>=draft.from)) {toast.error('يوجد تداخل مع إجازة أخرى');return;} setBusy(true); const ok=await change('حفظ إجازة',`${s.emps.find((e: any) => e.id===draft.emp)?.name} · ${draft.from} — ${draft.to}`,() => {s.leaves=s.leaves.filter((l: any)=>l.id!==draft.id);s.leaves.push({...draft,days:n});});setBusy(false);if(ok)setDraft(null); }}><Grid><F label="الموظف"><Sel value={draft.emp} onChange={e=>setDraft({...draft,emp:e.target.value})} options={active.map((e: any)=>[e.id,e.name])} /></F><F label="النوع"><Sel value={draft.type} onChange={e=>setDraft({...draft,type:e.target.value})} options={['سنوية','مرضية','بدون راتب','أخرى']} /></F><F label="من"><Inp required type="date" value={draft.from} onChange={e=>setDraft({...draft,from:e.target.value})} /></F><F label="إلى"><Inp required type="date" min={draft.from} value={draft.to} onChange={e=>setDraft({...draft,to:e.target.value})} /></F><F label="ملاحظات"><Inp value={draft.note || ''} onChange={e=>setDraft({...draft,note:e.target.value})} /></F></Grid><p className="text-sm text-muted-foreground">{leaveDays(draft.from,draft.to)} يوم</p><Submit busy={busy} /></form>}</Modal></>;
}
