import { useEffect, useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useStore, save, loadAll } from '@/lib/store';
import { TODAY, readSheet, wzStart, buildEnt, wzAnalyze, wzCommit, hm12, fmtM } from '@/lib/engine';
import { guardDates } from '@/lib/hr';
import { Modal, Grid, F, Sel, Inp, Bar, Tag } from '../ui';
import { Table } from './shared';
export function AttendanceImport({ open, onClose, file }: { open: boolean; onClose: () => void; file?: File | null }) {
  const s = useStore(); const [w, setW] = useState<any>(null); const [busy, setBusy] = useState(false); const [branch,setBranch] = useState(s.cfg.branches[0]); const [month,setMonth] = useState(TODAY.slice(0,7)); const [over,setOver] = useState(false);
  const fed = useRef<File | null>(null);
  useEffect(() => { if (open && file && fed.current !== file) { fed.current = file; setW(null); void upload(file); } }, [open, file]); // eslint-disable-line react-hooks/exhaustive-deps
  async function upload(file?: File) {
    if (!file) return; setBusy(true);
    try {
      const rows = await readSheet(file); const next = wzStart(rows,file.name,month);
      // Use what the file tells us (month in the title, device from saved matches); the pickers are only a fallback.
      if (!next.devGuess) next.dev = branch;
      next.step = 2;
      const ok = next.det && next.det.dayCols?.length && next.month && next.dev;
      if (ok) {
        buildEnt(next);
        const todo = next.ent.filter((en: any) => en.hasP && (!en.sel || en.conf !== 'عالية'));
        next.quick = true;
        if (!todo.length) { wzAnalyze(next); next.step = 4; }
        else { next.step = 3; next.onlyTodo = true; }
      }
      setW(next);
    }
    catch { toast.error('تعذّر قراءة الملف'); } finally { setBusy(false); }
  }
  function next() {
    if(!w.det || !w.det.dayCols?.length) {toast.error('حدد أعمدة الأيام أولاً');return;}
    buildEnt(w); setW({...w,step:3});
  }
  return <Modal wide title="استيراد البصمة" open={open} onClose={onClose}><div className="space-y-4"><Bar>{['الملف والجهاز','الأعمدة','مطابقة الموظفين','مراجعة الاستثناءات'].map((t,i)=><Tag key={t} c={(w?.step || 1)===i+1?'t-g':'t-m'}>{i+1} · {t}</Tag>)}</Bar>
    {w?.quick && <div className="rounded-2xl bg-st-green-soft px-4 py-2.5 text-sm text-st-green">تعرّف تلقائياً: <b>{w.fname}</b> · شهر <b>{w.month}</b>{w.monthAuto ? '' : ' (من الاختيار)'} · جهاز <b>{w.dev}</b>{w.devGuess ? '' : ' (من الاختيار)'} · {w.ent?.filter((e: any)=>e.sel).length || 0} موظف مطابق <button type="button" className="ms-2 underline" onClick={()=>setW({...w,step:2,quick:false})}>تعديل</button></div>}
    {!w && <><Grid><F label="جهاز الفرع"><Sel value={branch} onChange={e=>setBranch(e.target.value)} options={s.cfg.branches} /></F><F label="شهر التقرير"><Inp type="month" value={month} onChange={e=>setMonth(e.target.value)} /></F></Grid><label onDragOver={e=>{e.preventDefault();setOver(true);}} onDragLeave={()=>setOver(false)} onDrop={e=>{e.preventDefault();setOver(false);void upload(e.dataTransfer.files?.[0]);}} className={'flex cursor-pointer flex-col items-center gap-2 rounded-3xl border-2 border-dashed px-6 py-10 text-center transition '+(over?'border-primary bg-accent':'border-olive/50 bg-card hover:bg-accent/50')}><UploadCloud className="size-10 text-primary" /><span className="font-bold text-primary">اسحب ملف جهاز البصمة وأفلته هنا</span><span className="text-xs text-muted-foreground">أو اضغط لاختياره · Excel أو CSV · الشهر والجهاز يتعرف عليهم تلقائياً</span><input type="file" className="hidden" accept=".xlsx,.xls,.csv" disabled={busy} onChange={e=>void upload(e.target.files?.[0])} /></label>{busy && <p>جاري قراءة الملف…</p>}</>}
    {w?.step===2 && <><p className="font-semibold">{w.fname}</p><Grid><F label="الجهاز"><Sel value={w.dev} onChange={e=>setW({...w,dev:e.target.value})} options={s.cfg.branches} /></F><F label="شهر التقرير"><Inp required type="month" value={w.month} onChange={e=>setW({...w,month:e.target.value})} /></F><F label="صف العناوين"><Inp type="number" min="1" max={w.rows.length} value={(w.det?.hi ?? 0)+1} onChange={e=>{const hi=+e.target.value-1;setW({...w,det:{...(w.det || {}),hi,header:w.rows[hi] || [],dayCols:w.det?.dayCols || [],idCol:w.det?.idCol ?? 0,nameCol:w.det?.nameCol ?? 1,deptCol:w.det?.deptCol ?? -1}});}} /></F>{[['idCol','عمود رقم الموظف'],['nameCol','عمود الاسم'],['deptCol','عمود القسم']].map(([k = "",l = ""])=><F label={l} key={k}><Sel value={String(w.det?.[k] ?? -1)} onChange={e=>setW({...w,det:{...w.det,[k]:+e.target.value}})} options={[[ '-1','غير موجود' ],...(w.rows[w.det?.hi ?? 0] || []).map((v: any,i: number)=>[String(i),`${i+1}: ${v || '—'}`])]} /></F>)}</Grid>
    <details open={!w.det?.dayCols?.length}><summary className="cursor-pointer">أعمدة الأيام ({w.det?.dayCols?.length || 0})</summary><div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-3">{Array.from({length:31},(_,i)=>i+1).map(day=><F label={String(day)} key={day}><Sel value={String(w.det?.dayCols?.find((d: any)=>d.day===day)?.col ?? -1)} onChange={e=>{const cols=(w.det?.dayCols || []).filter((d: any)=>d.day!==day);if(+e.target.value>=0)cols.push({day,col:+e.target.value});setW({...w,det:{...w.det,dayCols:cols}});}} options={[[ '-1','—' ],...(w.rows[w.det?.hi ?? 0] || []).map((v: any,i: number)=>[String(i),`${i+1}: ${v}`])]} /></F>)}</div></details><Table heads={(w.rows[w.det?.hi ?? 0] || []).slice(0,8).map(String)}>{w.rows.slice((w.det?.hi ?? 0)+1,(w.det?.hi ?? 0)+4).map((r: any[],i: number)=><tr key={i}>{r.slice(0,8).map((v,j)=><td key={j}>{String(v)}</td>)}</tr>)}</Table><Button disabled={!w.month || !w.dev} onClick={next}>مطابقة الموظفين</Button></>}
    {w?.step===3 && <>{w.onlyTodo && <div className="flex flex-wrap items-center gap-2 text-sm"><span className="font-semibold text-primary">يحتاج تأكيدك فقط:</span><span className="text-muted-foreground">{(()=>{const ok=w.ent.filter((en: any)=>en.hasP&&en.sel&&en.conf==='عالية').length;return ok?`${ok} موظف مطابقين من الاستيراد السابق ومخفيين.`:'أول استيراد لهذا الجهاز: طابق الأسماء مرة وحدة، والمرات الجاية يتخطاها.';})()}</span><button type="button" className="underline" onClick={()=>setW({...w,onlyTodo:false})}>عرض الكل</button></div>}<Table heads={['اسم الجهاز','الرقم','الموظف','المطابقة']}>{w.ent.filter((en: any)=>en.hasP && (!w.onlyTodo || !en.sel || en.conf!=='عالية' || en._touched)).map((en: any)=><tr key={en.key}><td>{en.name}</td><td>{en.id}</td><td><Sel aria-label={`مطابقة ${en.name}`} value={en.sel} onChange={e=>{en.sel=e.target.value;en._touched=true;setW({...w});}} options={[[ '', 'تجاهل الصف' ],...s.emps.map((e: any)=>[e.id,`${e.name} · ${e.branch}`])]} /></td><td><Tag c={en.conf==='عالية'?'t-g':'t-o'}>{en.how}</Tag></td></tr>)}</Table><Bar><Button variant="outline" onClick={()=>setW({...w,step:2})}>رجوع</Button><Button onClick={()=>{wzAnalyze(w);setW({...w,step:4});}}>معاينة النتائج</Button></Bar></>}
    {w?.step===4 && <><Bar><Tag c="t-g">{w.res.days} سجل يومي</Tag><Tag c="t-o">{w.res.exc.length} استثناء</Tag><Tag>{w.res.dups} بصمة مكررة</Tag><Tag c="t-o">{w.res.orph.length} بصمة غير موزعة</Tag></Bar>{w.res.ign.length>0 && <p className="text-st-orange text-sm">صفوف متجاهلة: {w.res.ign.join('، ')}</p>}{w.res.noShift.length>0 && <p className="text-st-orange text-sm">بدون دوام: {w.res.noShift.join('، ')}</p>}<Table heads={['الموظف','اليوم','دخول','خروج','التأخير','الاستثناء']} empty={!w.res.exc.length}>{w.res.exc.map((r: any,i: number)=><tr key={i}><td>{r.e.name}</td><td>{r.d}</td><td>{hm12(r.inT)}</td><td>{hm12(r.outT)}</td><td>{fmtM(r.late)}</td><td>{r.flags.join('، ')}</td></tr>)}</Table><Bar><Button variant="outline" onClick={()=>setW({...w,step:3})}>رجوع</Button><Button disabled={busy} onClick={async()=>{if(!guardDates([w.month+'-01',...Object.keys(w.res.recs).map(k=>k.split('|')[1] ?? w.month+'-01')]))return;setBusy(true);try{const err=wzCommit(w);if(err){toast.error(err);return;}await save();toast.success('تم استيراد البصمة');setW(null);onClose();}catch{toast.error('تعذّر حفظ الاستيراد. أُعيد تحميل البيانات المحفوظة.');await loadAll().catch(()=>{});}finally{setBusy(false);}}}>تأكيد الاستيراد</Button></Bar></>}
    {w && <Button variant="ghost" disabled={busy} onClick={()=>setW(null)}>اختيار ملف آخر</Button>}
  </div></Modal>;
}
