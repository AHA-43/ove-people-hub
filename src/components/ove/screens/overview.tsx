import { useState, type ComponentType, type ReactNode } from 'react';
import { AlertTriangle, CalendarClock, CalendarDays, Clock, FileText, Fingerprint, Landmark, Moon, ShieldAlert, Store, Sun, Upload, UserCheck, UserX, Users, Wallet } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useStore } from '@/lib/store';
import { TODAY, monthRows, dstat, cstat, needsHC, needsIQ, diffDays, fmtM, uid, coverOf } from '@/lib/engine';
import { change, healthAlert, iqamaAlert, summarize } from '@/lib/hr';
import { PageTitle, Kpi, Tag, Empty, Modal, F, Inp, Bar } from '../ui';
import { Table, Exports, Edit, Submit } from './shared';
import { PendingBanner } from './pending-banner';
import { AppAdoption } from './accounts';
import { endOfService, serviceLabel } from '@/lib/eos';

export function Dashboard() {
  const s = useStore(); const rows = monthRows(TODAY.slice(0,7)); const today = rows.filter((r: any) => r.d === TODAY);
  const hc = s.emps.filter((e: any) => needsHC(e) && healthAlert(e, diffDays(e.hcEnd || TODAY,TODAY)));
  const iq = s.emps.filter((e: any) => needsIQ(e) && iqamaAlert(e, diffDays(e.iqEnd || TODAY,TODAY)));
  const contracts = s.emps.filter((e: any) => e.status !== 'inactive' && (cstat(e).d <= 60 || e.verify || !e.end && e.ctype !== 'غير محدد المدة'));
  const ranking = summarize(rows).filter(x => x.late > 0).sort((a,b) => b.late-a.late).slice(0,8);
  const active = s.emps.filter((e: any) => e.status !== 'inactive');
  const present = today.filter((r: any) => !r.absent).length;
  const late = today.filter((r: any) => r.over > 0).length;
  const absent = today.filter((r: any) => r.absent && r.needs).length;
  const scheduled = (s.cfg.branches as string[]).reduce((n, b) => { const c = coverOf(b, TODAY); return n + c.am + c.pm; }, 0);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'صباح الخير' : 'مساء الخير';
  const date = new Intl.DateTimeFormat('ar-SA',{ dateStyle:'full',calendar:'gregory' }).format(new Date(TODAY+'T12:00:00'));
  const hijri = (() => { try { return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura',{ day:'numeric', month:'long', year:'numeric' }).format(new Date(TODAY+'T12:00:00')); } catch { return ''; } })();
  const imported = !!s.months[TODAY.slice(0,7)];
  return <>
    <section className="hero-forest relative mb-5 overflow-hidden rounded-[2rem] p-6 shadow-lift md:p-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="pointer-events-none absolute -top-24 -end-16 size-72 rounded-full bg-olive/15" />
      <div className="pointer-events-none absolute -bottom-20 start-1/3 size-56 rounded-full bg-white/5" />
      <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
        <div className="flex-1">
          <p className="text-sm text-white/65">{date}{hijri && <span className="text-white/50"> · {hijri}</span>}</p>
          <h1 className="mt-1 text-3xl font-bold md:text-4xl">{greet} 👋</h1>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-white/75">لوحة الموارد البشرية لـ OVE Café · {active.length} موظفاً على رأس العمل في {s.cfg.branches.length} فروع.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <HeroLink to="/attendance" icon={Upload}>استيراد البصمات</HeroLink>
            <HeroLink to="/schedule" icon={CalendarDays}>جدول الأسبوع</HeroLink>
            <HeroLink to="/payroll" icon={Wallet}>الرواتب</HeroLink>
          </div>
        </div>
        <Ring value={present} total={imported ? Math.max(scheduled, present) : 0} />
      </div>
    </section>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Kpi icon={Users} tone="forest" n={active.length} label="على رأس العمل" />
      <Kpi icon={UserCheck} tone="green" n={present} label="حاضر اليوم" hint={imported ? `من ${scheduled} بالجدول` : 'لم تُستورد البصمات بعد'} />
      <Kpi icon={Clock} tone="gold" n={late} label="متأخر فوق السماح" />
      <Kpi icon={UserX} tone="red" n={absent} label="غياب للمراجعة" />
    </div>
    <PendingBanner />
    <AppAdoption />
    {!imported && <div className="mt-4 flex items-center gap-3 rounded-2xl border border-dashed border-sage/60 bg-card/60 px-4 py-3 text-sm text-muted-foreground"><Fingerprint className="size-5 text-sage" />لم تُستورد بصمات الشهر الحالي بعد.<Link to="/attendance" className="ms-auto font-semibold text-primary">استيراد الآن ←</Link></div>}
    <h2 className="mb-3 mt-8 text-lg font-bold text-primary">الفروع اليوم</h2>
    <div className="grid gap-3 md:grid-cols-3">
      {(s.cfg.branches as string[]).map((b) => { const c = coverOf(b, TODAY); const staff = active.filter((e: any) => e.branch === b && e.cat === 'موظف فرع').length; const inB = today.filter((r: any) => r.e.branch === b && !r.absent).length; const total = c.am + c.pm; const pct = total ? Math.min(100, Math.round(inB / total * 100)) : 0; return (
        <div key={b} className="card-soft group transition hover:-translate-y-0.5 hover:shadow-lift">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-accent text-primary"><Store className="size-5" /></span>
            <div className="flex-1"><div className="font-bold text-primary">{b}</div><div className="text-xs text-muted-foreground">{staff} موظف</div></div>
            {imported && <span className="text-2xl font-bold tabular-nums text-primary">{inB}<span className="text-sm text-muted-foreground">/{total}</span></span>}
          </div>
          <div className="mt-4 flex gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2.5 py-1 text-gold"><Sun className="size-3.5" />صباحي {c.am}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#e2ebef] px-2.5 py-1 text-[#3a5a6e]"><Moon className="size-3.5" />مسائي {c.pm}</span>
          </div>
          {imported && <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-gradient-to-l from-primary to-[#5e8b4e] transition-all duration-700" style={{ width: pct + '%' }} /></div>}
        </div>); })}
    </div>
    <div className="mt-8 grid gap-5 lg:grid-cols-2">
      <section className="card-soft"><h2 className="mb-3 flex items-center gap-2 font-bold text-primary"><ShieldAlert className="size-5 text-st-orange" />تنبيهات الوثائق <span className="rounded-full bg-st-orange-soft px-2 text-xs text-st-orange">{hc.length + iq.length}</span></h2><Table heads={['الموظف','الوثيقة','الحالة']} empty={!hc.length && !iq.length}>{[...hc.map((e: any) => ({e,type:'الشهادة الصحية',end:e.hcEnd})), ...iq.map((e: any) => ({e,type:'الإقامة',end:e.iqEnd}))].map(({e,type,end}) => <tr key={e.id+type}><td><Link to="/employees" className="font-semibold">{e.name}</Link><div className="text-xs text-muted-foreground">{e.branch}</div></td><td>{type}</td><td><Tag c={dstat(end).c}>{dstat(end).t}</Tag></td></tr>)}</Table></section>
      <div className="space-y-5">
        <section className="card-soft"><h2 className="mb-3 flex items-center gap-2 font-bold text-primary"><Clock className="size-5 text-gold" />التأخير · الشهر الحالي</h2><Table heads={['الموظف','أيام التأخير','إجمالي التأخير','فوق السماح']} empty={!ranking.length}>{ranking.map(x => <tr key={x.e.id}><td className="font-medium">{x.e.name}</td><td>{x.lateDays}</td><td>{fmtM(x.late)}</td><td>{fmtM(x.over)}</td></tr>)}</Table></section>
        <section className="card-soft"><h2 className="mb-3 flex items-center gap-2 font-bold text-primary"><FileText className="size-5 text-sage" />العقود للمتابعة</h2><Table heads={['الموظف','الحالة']} empty={!contracts.length}>{contracts.map((e: any) => <tr key={e.id}><td><Link to="/contracts" className="font-medium">{e.name}</Link></td><td><Tag c={cstat(e).c}>{cstat(e).t}</Tag></td></tr>)}</Table></section>
      </div>
    </div>
  </>;
}

function HeroLink({ to, icon: Icon, children }: { to: '/attendance' | '/schedule' | '/payroll'; icon: ComponentType<{ className?: string }>; children: ReactNode }) {
  return <Link to={to} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium backdrop-blur transition hover:bg-white/20"><Icon className="size-4" />{children}</Link>;
}

/** Donut showing today's attendance against the schedule. */
function Ring({ value, total }: { value: number; total: number }) {
  const pct = total ? Math.min(1, value / total) : 0;
  const R = 52; const C = 2 * Math.PI * R;
  return (
    <div className="relative mx-auto size-40 shrink-0 md:mx-0">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <circle cx="60" cy="60" r={R} fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="10" />
        <circle cx="60" cy="60" r={R} fill="none" stroke="url(#ring)" strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} style={{ transition: 'stroke-dashoffset 1s ease' }} />
        <defs><linearGradient id="ring" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#d9e4bf" /><stop offset="1" stopColor="#a9b78a" /></linearGradient></defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-3xl font-bold tabular-nums">{total ? Math.round(pct * 100) + '%' : '—'}</span>
        <span className="text-[11px] text-white/65">{total ? `${value} من ${total} حاضر` : 'حضور اليوم'}</span>
      </div>
    </div>
  );
}
export function Contracts() {
  const s = useStore(); const [q,setQ] = useState(''); const [draft,setDraft] = useState<any>(null); const [busy,setBusy] = useState(false);
  const list = s.emps.filter((e: any) => e.name.includes(q)).sort((a: any,b: any) => cstat(a).d-cstat(b).d);
  const unpaid = (id: string) => s.leaves.filter((l: any) => l.emp === id && l.type === 'بدون راتب').reduce((t: number, l: any) => t + (+l.days || 0), 0);
  const eosOf = (e: any) => endOfService(e, e.status === 'inactive' && e.end ? e.end : TODAY, unpaid(e.id));
  const activeEos = s.emps.filter((e: any) => e.status !== 'inactive').map((e: any) => ({ e, r: eosOf(e) }));
  const liability = activeEos.reduce((t: number, x: any) => t + (x.r?.full || 0), 0);
  const missingEos = activeEos.filter((x: any) => !x.r || !x.r.wage).length;
  const money = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 0 });
  return <><PageTitle>العقود</PageTitle><div className="mb-5 grid gap-3 sm:grid-cols-3"><Kpi icon={Landmark} tone="forest" n={money(liability)} label="مخصص نهاية الخدمة (ريال)" hint="لو انتهت كل العقود اليوم · المادة 84" /><Kpi icon={CalendarClock} tone="gold" n={s.emps.filter((e: any) => e.status !== 'inactive' && cstat(e).d <= 60).length} label="عقود تنتهي خلال 60 يوماً" /><Kpi icon={AlertTriangle} tone="red" n={missingEos} label="بدون تاريخ مباشرة أو راتب" hint="مطلوبة لحساب نهاية الخدمة" /></div><Bar><Inp className="max-w-sm" placeholder="بحث بالاسم" value={q} onChange={e => setQ(e.target.value)} /><Exports name="ove-contracts" rows={[[ 'الموظف','نوع العقد','بداية','نهاية','الحالة','مدة الخدمة (يوم)','نهاية الخدمة','عند الاستقالة' ],...list.map((e: any) => { const r = eosOf(e); return [e.name,e.ctype,e.start,e.end,cstat(e).t,r?.days ?? '',r?.full ?? '',r?.resignation ?? ''] })]} /></Bar><div className="mt-4"><Table heads={['الموظف','النوع','البداية','النهاية','الحالة','مدة الخدمة','نهاية الخدمة','']} empty={!list.length}>{list.map((e: any) => { const r = eosOf(e); return <tr key={e.id}><td className="font-medium">{e.name}</td><td>{e.ctype || '—'}</td><td>{e.start || '—'}</td><td>{e.end || '—'}</td><td><Tag c={cstat(e).c}>{cstat(e).t}</Tag></td><td className="whitespace-nowrap">{r ? serviceLabel(r.days) : <span className="text-xs text-muted-foreground">لا يوجد تاريخ مباشرة</span>}</td><td className="whitespace-nowrap">{r && r.wage ? <><div className="font-semibold text-primary">{money(r.full)} ريال</div><div className="text-[11px] text-muted-foreground">عند الاستقالة: {money(r.resignation)}</div></> : <span className="text-xs text-muted-foreground">{r ? 'الراتب غير مسجّل' : '—'}</span>}</td><td><Edit onClick={() => setDraft({id:e.id,start:e.start || '',end:e.end || '',verify:!!e.verify})} /></td></tr> })}</Table><p className="mt-3 text-xs text-muted-foreground">نهاية الخدمة حسب نظام العمل: نصف راتب شهر عن كل سنة من أول 5 سنوات، وراتب شهر كامل عن كل سنة بعدها، وكسور السنة بنسبتها، على آخر أجر (الأساسي + البدلات). عند الاستقالة: لا شيء قبل سنتين، الثلث من 2 إلى 5، الثلثان من 5 إلى 10، كاملة بعد 10. أيام الإجازة بدون راتب لا تُحسب من الخدمة.</p></div><h2 className="font-semibold text-primary mt-8 mb-3">سجل التجديدات</h2><Table heads={['الموظف','التاريخ','النهاية السابقة','النهاية الجديدة']} empty={!s.clog.length}>{s.clog.slice().reverse().map((l: any,i: number) => <tr key={i}><td>{s.emps.find((e: any) => e.id === l.emp)?.name || 'موظف محذوف'}</td><td>{l.date}</td><td>{l.from || '—'}</td><td>{l.to}</td></tr>)}</Table><Modal title="تحديث العقد" open={!!draft} onClose={() => setDraft(null)}>{draft && <form className="space-y-4" onSubmit={async ev => { ev.preventDefault(); if (draft.end && draft.start && draft.end < draft.start) return; setBusy(true); const ok = await change('تحديث عقد',s.emps.find((e: any) => e.id === draft.id)?.name || '',() => { const e = s.emps.find((e: any) => e.id === draft.id); if (!e) return; if (e.end !== draft.end) s.clog.push({id:uid(),emp:e.id,date:TODAY,from:e.end,to:draft.end}); Object.assign(e,draft); }); setBusy(false); if (ok) setDraft(null); }}><F label="بداية العقد"><Inp type="date" value={draft.start} onChange={e => setDraft({...draft,start:e.target.value})} /></F><F label="نهاية العقد"><Inp type="date" min={draft.start} value={draft.end} onChange={e => setDraft({...draft,end:e.target.value})} /></F><F label="يحتاج تحقق"><input type="checkbox" checked={draft.verify} onChange={e => setDraft({...draft,verify:e.target.checked})} /></F><Submit busy={busy} /></form>}</Modal></>;
}
export function Organization() {
  const s = useStore(); const groups = [...s.cfg.branches,'إدارة','جزئي / مقابل شهري'];
  return <><PageTitle sub={s.cfg.company}>الهيكل التنظيمي</PageTitle><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">{groups.map((g: string) => { const list = s.emps.filter((e: any) => e.status !== 'inactive' && (s.cfg.branches.includes(g) ? e.branch === g && e.cat === 'موظف فرع' : e.cat === g)); return <section key={g}><h2 className="border-b-2 border-sage pb-3 font-semibold text-primary">{g} <span className="text-muted-foreground">· {list.length}</span></h2>{list.length ? list.map((e: any) => <div key={e.id} className="py-4 border-b"><div className="font-semibold">{e.name}</div><div className="text-sm text-muted-foreground">{e.position || e.cat}{e.mgr && ` · يتبع ${e.mgr}`}</div></div>) : <Empty>لا يوجد موظفون</Empty>}</section>; })}</div></>;
}
export function Audit() {
  const s = useStore(); const [q,setQ] = useState(''); const [limit,setLimit] = useState(100);
  const list = s.log.slice().reverse().filter((l: any) => (l.a+' '+l.d+' '+(l.u || '')).includes(q));
  return <><PageTitle>سجل التتبع</PageTitle><Bar><Inp className="max-w-sm" placeholder="بحث في السجل" value={q} onChange={e => setQ(e.target.value)} /><Exports name="ove-audit" rows={[[ 'الوقت','الإجراء','التفاصيل','المستخدم' ],...list.map((l: any) => [l.t,l.a,l.d,l.u])]} /></Bar><div className="mt-4"><Table heads={['الوقت','الإجراء','التفاصيل','بواسطة']} empty={!list.length}>{list.slice(0,limit).map((l: any,i: number) => <tr key={i}><td className="whitespace-nowrap">{new Date(l.t).toLocaleString('ar-SA',{calendar:'gregory',hour12:true})}</td><td>{l.a}</td><td>{l.d}</td><td>{l.u || 'المالك'}</td></tr>)}</Table></div>{list.length > limit && <Button className="mt-4" variant="outline" onClick={() => setLimit(limit+100)}>عرض المزيد</Button>}</>;
}
