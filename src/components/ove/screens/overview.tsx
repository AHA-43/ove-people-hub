import { ESign } from './e-contracts';
import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { AlertTriangle, CalendarClock, CalendarDays, Clock, FileText, Fingerprint, Landmark, Moon, ShieldAlert, Store, Sun, Upload, UserCheck, UserX, Users, Wallet } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useStore } from '@/lib/store';
import { TODAY, mins, monthRows, lastAttDate, dstat, cstat, needsHC, needsIQ, diffDays, fmtM, uid, coverOf } from '@/lib/engine';
import { change, healthAlert, iqamaAlert, summarize } from '@/lib/hr';
import { PageTitle, Kpi, Tag, Empty, Modal, F, Inp, Bar } from '../ui';
import { Table, Exports, Edit, Submit } from './shared';
import { PendingBanner } from './pending-banner';
import { HealthBanner } from './health-banner';
import { OwnerPush } from './owner-push';
import { openProfile } from './profile';
import { AppAdoption } from './accounts';
import { endOfService, serviceLabel } from '@/lib/eos';
import { openAssets } from './custody';
import { ReportButton } from './report-button';
import { monthLabel } from '@/lib/monthly-report';

export function Dashboard() {
  const s = useStore(); const rows = monthRows(TODAY.slice(0,7)); const today = rows.filter((r: any) => r.d === TODAY);
  const hc = s.emps.filter((e: any) => needsHC(e) && healthAlert(e, diffDays(e.hcEnd || TODAY,TODAY)));
  const iq = s.emps.filter((e: any) => needsIQ(e) && iqamaAlert(e, diffDays(e.iqEnd || TODAY,TODAY)));
  // Work permits (رخصة العمل) that end within 60 days or already ended, for active employees.
  const permits = s.emps.filter((e: any) => e.status !== 'inactive' && e.workPermitEnd && diffDays(e.workPermitEnd, TODAY) <= 60);
  const contracts = s.emps.filter((e: any) => e.status !== 'inactive' && (cstat(e).d <= 60 || e.verify || !e.end && e.ctype !== 'غير محدد المدة'));
  const ranking = summarize(rows).filter(x => x.late > 0).sort((a,b) => b.late-a.late).slice(0,8);
  const active = s.emps.filter((e: any) => e.status !== 'inactive');
  const present = today.filter((r: any) => !r.absent).length;
  const late = today.filter((r: any) => r.over > 0).length;
  // Someone is only "absent" once their shift has actually started (plus the grace time); before that they are just upcoming.
  const nowM = new Date().getHours() * 60 + new Date().getMinutes(), graceM = Number(s.cfg.grace) || 15;
  const noPunch = today.filter((r: any) => r.absent && r.needs);
  const absentToday = noPunch.filter((r: any) => !r.sh || mins(r.sh.in) + graceM <= nowM);
  const notStarted = noPunch.filter((r: any) => !absentToday.includes(r));
  const absent = absentToday.length;
  const scheduled = (s.cfg.branches as string[]).reduce((n, b) => { const c = coverOf(b, TODAY); return n + c.am + c.pm; }, 0);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'صباح الخير' : 'مساء الخير';
  const date = new Intl.DateTimeFormat('ar-SA',{ dateStyle:'full',calendar:'gregory' }).format(new Date(TODAY+'T12:00:00'));
  const hijri = (() => { try { return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura',{ day:'numeric', month:'long', year:'numeric' }).format(new Date(TODAY+'T12:00:00')); } catch { return ''; } })();
  const imported = !!s.months[TODAY.slice(0,7)];
  const lastDay = lastAttDate(); const todayIn = !!lastDay && lastDay >= TODAY;
  const notYet = lastDay ? `بصمات اليوم ما استوردت بعد · آخر يوم مستورد ${lastDay}` : 'لم تُستورد البصمات بعد';
  return <>
    <section className="hero-forest relative mb-5 overflow-hidden rounded-[2rem] p-5 shadow-lift md:p-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="pointer-events-none absolute -top-24 -end-16 size-72 rounded-full bg-olive/15" />
      <div className="pointer-events-none absolute -bottom-20 start-1/3 size-56 rounded-full bg-white/5" />
      <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
        <div className="flex-1">
          <p className="text-sm text-white/65">{date}{hijri && <span className="text-white/50"> · {hijri}</span>}</p>
          <h1 className="mt-1 text-2xl font-bold md:text-4xl">{greet} 👋</h1>
          <p className="mt-2 hidden max-w-md text-sm leading-relaxed text-white/75 md:block">لوحة الموارد البشرية لـ OVE Café · {active.length} موظفاً على رأس العمل في {s.cfg.branches.length} فروع.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <HeroLink to="/attendance" icon={Upload}>استيراد البصمات</HeroLink>
            <HeroLink to="/schedule" icon={CalendarDays}>جدول الأسبوع</HeroLink>
            <HeroLink to="/payroll" icon={Wallet}>الرواتب</HeroLink>
          </div>
        </div>
        <div className="hidden md:block"><Ring value={present} total={todayIn ? Math.max(scheduled, present) : 0} /></div>
        <div className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 md:hidden">
          <span className="text-2xl font-bold tabular-nums">{todayIn ? present : '—'}</span>
          <span className="text-sm text-white/75">{todayIn ? `حاضر من ${Math.max(scheduled, present)} بالجدول اليوم` : notYet}</span>
        </div>
      </div>
    </section>
    <HealthBanner />
    <PendingBanner />
    {todayIn && absentToday.length ? (
      <section className="card-soft mt-4">
        <h2 className="mb-1 flex items-center gap-2 font-bold text-primary"><UserX className="size-5 text-st-red" />غياب اليوم <span className="rounded-full bg-st-red/10 px-2 text-xs text-st-red">{absentToday.length}</span></h2>
        <p className="mb-2 text-xs text-muted-foreground">عندهم دوام اليوم وما لهم بصمة. راجعهم أو سجّل لهم إجازة.</p>
        <ShortList empty="" items={absentToday.map((r: any) => ({ key: r.e.id, emp: r.e.id, title: r.e.name, sub: r.e.branch || r.e.cat || '', tag: <Tag c="t-r">بدون بصمة</Tag> }))} />
        {notStarted.length ? <p className="mt-3 text-xs text-muted-foreground">لم يبدأ دوامهم بعد ({notStarted.length}): {notStarted.map((r: any) => `${r.e.name} ${r.sh?.in || ''}`).join('، ')}</p> : null}
      </section>
    ) : notStarted.length && todayIn ? (
      <section className="card-soft mt-4">
        <p className="text-sm text-muted-foreground">لا غياب حتى الآن. لم يبدأ دوام: {notStarted.map((r: any) => `${r.e.name} ${r.sh?.in || ''}`).join('، ')}</p>
      </section>
    ) : null}
    <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Kpi icon={Users} tone="forest" n={active.length} label="على رأس العمل" />
      <Kpi icon={UserCheck} tone="green" n={todayIn ? present : '—'} label="حاضر اليوم" hint={todayIn ? `من ${scheduled} بالجدول` : notYet} />
      <Kpi icon={Clock} tone="gold" n={todayIn ? late : '—'} label="متأخر فوق السماح" />
      <Kpi icon={UserX} tone="red" n={todayIn ? absent : '—'} label="غياب للمراجعة" hint={todayIn ? undefined : 'يظهر بعد استيراد ملف اليوم'} />
    </div>
    {+TODAY.slice(8, 10) <= 7 ? (() => { const d = new Date(+TODAY.slice(0, 4), +TODAY.slice(5, 7) - 2, 1); const pm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; return (
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-olive/40 bg-card px-4 py-3">
        <span className="font-semibold text-primary">تقرير شهر {monthLabel(pm)} جاهز</span>
        <span className="text-sm text-muted-foreground">الحضور والتأخير والإجازات والرواتب والوثائق في ملف واحد.</span>
        <span className="ms-auto"><ReportButton month={pm} label="تحميل التقرير" /></span>
      </div>); })() : null}
    <OwnerPush />
    <FollowUp hc={hc} iq={iq} permits={permits} contracts={contracts} />
    <AppAdoption />
    {!imported && <div className="mt-4 flex items-center gap-3 rounded-2xl border border-dashed border-sage/60 bg-card/60 px-4 py-3 text-sm text-muted-foreground"><Fingerprint className="size-5 text-sage" />لم تُستورد بصمات الشهر الحالي بعد.<Link to="/attendance" className="ms-auto font-semibold text-primary">استيراد الآن ←</Link></div>}
    <h2 className="mb-3 mt-8 text-lg font-bold text-primary">الفروع اليوم</h2>
    <div className="grid gap-3 md:grid-cols-3">
      {(s.cfg.branches as string[]).map((b) => { const c = coverOf(b, TODAY); const staff = active.filter((e: any) => e.branch === b && e.cat === 'موظف فرع').length; const inB = today.filter((r: any) => r.e.branch === b && !r.absent).length; const total = c.am + c.pm; const pct = total ? Math.min(100, Math.round(inB / total * 100)) : 0; return (
        <div key={b} className="card-soft group transition hover:-translate-y-0.5 hover:shadow-lift">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-accent text-primary"><Store className="size-5" /></span>
            <div className="flex-1"><div className="font-bold text-primary">{b}</div><div className="text-xs text-muted-foreground">{staff} موظف</div></div>
            {imported && <span className="text-2xl font-bold tabular-nums text-primary">{todayIn ? inB : '—'}<span className="text-sm text-muted-foreground">/{total}</span></span>}
          </div>
          <div className="mt-4 flex gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2.5 py-1 text-gold"><Sun className="size-3.5" />صباحي {c.am}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#e2ebef] px-2.5 py-1 text-[#3a5a6e]"><Moon className="size-3.5" />مسائي {c.pm}</span>
          </div>
          {imported && <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-gradient-to-l from-primary to-[#5e8b4e] transition-all duration-700" style={{ width: pct + '%' }} /></div>}
        </div>); })}
    </div>
    <section className="card-soft mt-8">
      <h2 className="mb-3 flex items-center gap-2 font-bold text-primary"><Clock className="size-5 text-gold" />الأكثر تأخيراً · الشهر الحالي</h2>
      <ShortList empty="ما فيه تأخير هذا الشهر 🌿" items={ranking.map((x) => ({ key: x.e.id, emp: x.e.id, title: x.e.name, sub: `${x.lateDays} يوم تأخير`, tag: <span className="text-sm font-semibold tabular-nums text-gold">{fmtM(x.late)}</span> }))} />
    </section>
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
  const [held,setHeld] = useState<Record<string, number>>({});
  useEffect(() => { openAssets().then(a => { const m: Record<string, number> = {}; for (const x of a) m[x.emp_id] = (m[x.emp_id] || 0) + 1; setHeld(m); }); }, []);
  const list = s.emps.filter((e: any) => e.name.includes(q)).sort((a: any,b: any) => cstat(a).d-cstat(b).d);
  const unpaid = (id: string) => s.leaves.filter((l: any) => l.emp === id && l.type === 'بدون راتب').reduce((t: number, l: any) => t + (+l.days || 0), 0);
  const eosOf = (e: any) => endOfService(e, e.status === 'inactive' && e.end ? e.end : TODAY, unpaid(e.id));
  const activeEos = s.emps.filter((e: any) => e.status !== 'inactive').map((e: any) => ({ e, r: eosOf(e) }));
  const liability = activeEos.reduce((t: number, x: any) => t + (x.r?.full || 0), 0);
  const missingEos = activeEos.filter((x: any) => !x.r || !x.r.wage).length;
  const money = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 0 });
  return <><PageTitle>العقود</PageTitle><div className="mb-5 grid gap-3 sm:grid-cols-3"><Kpi icon={Landmark} tone="forest" n={money(liability)} label="مخصص نهاية الخدمة (ريال)" hint="لو انتهت كل العقود اليوم · المادة 84" /><Kpi icon={CalendarClock} tone="gold" n={s.emps.filter((e: any) => e.status !== 'inactive' && cstat(e).d <= 60).length} label="عقود تنتهي خلال 60 يوماً" /><Kpi icon={AlertTriangle} tone="red" n={missingEos} label="بدون تاريخ مباشرة أو راتب" hint="مطلوبة لحساب نهاية الخدمة" /></div><Bar><Inp className="max-w-sm" placeholder="بحث بالاسم" value={q} onChange={e => setQ(e.target.value)} /><Exports name="ove-contracts" rows={[[ 'الموظف','نوع العقد','بداية','نهاية','الحالة','مدة الخدمة (يوم)','نهاية الخدمة','عند الاستقالة' ],...list.map((e: any) => { const r = eosOf(e); return [e.name,e.ctype,e.start,e.end,cstat(e).t,r?.days ?? '',r?.full ?? '',r?.resignation ?? ''] })]} /></Bar><div className="mt-4"><Table cards={false} heads={['الموظف','النوع','البداية','النهاية','الحالة','مدة الخدمة','نهاية الخدمة','']} empty={!list.length}>{list.map((e: any) => { const r = eosOf(e); return <tr key={e.id}><td className="font-medium">{e.name}{held[e.id] ? <Link to="/custody" className="ms-2 align-middle"><Tag c="t-y">{held[e.id]} عُهد</Tag></Link> : null}</td><td>{e.ctype || '—'}</td><td>{e.start || '—'}</td><td>{e.end || '—'}</td><td><Tag c={cstat(e).c}>{cstat(e).t}</Tag></td><td className="whitespace-nowrap">{r ? serviceLabel(r.days) : <span className="text-xs text-muted-foreground">لا يوجد تاريخ مباشرة</span>}</td><td className="whitespace-nowrap">{r && r.wage ? <><div className="font-semibold text-primary">{money(r.full)} ريال</div><div className="text-[11px] text-muted-foreground">عند الاستقالة: {money(r.resignation)}</div></> : <span className="text-xs text-muted-foreground">{r ? 'الراتب غير مسجّل' : '—'}</span>}</td><td><Edit onClick={() => setDraft({id:e.id,start:e.start || '',end:e.end || '',verify:!!e.verify})} /></td></tr> })}</Table><p className="mt-3 text-xs text-muted-foreground">نهاية الخدمة حسب نظام العمل: نصف راتب شهر عن كل سنة من أول 5 سنوات، وراتب شهر كامل عن كل سنة بعدها، وكسور السنة بنسبتها، على آخر أجر (الأساسي + البدلات). عند الاستقالة: لا شيء قبل سنتين، الثلث من 2 إلى 5، الثلثان من 5 إلى 10، كاملة بعد 10. أيام الإجازة بدون راتب لا تُحسب من الخدمة. وسم «عُهد» يعني أن الموظف ما زال يحمل أغراضاً للشركة يجب استرجاعها قبل المخالصة.</p></div><ESign /><h2 className="font-semibold text-primary mt-8 mb-3">سجل التجديدات</h2><Table heads={['الموظف','التاريخ','النهاية السابقة','النهاية الجديدة']} empty={!s.clog.length}>{s.clog.slice().reverse().map((l: any,i: number) => <tr key={i}><td>{s.emps.find((e: any) => e.id === l.emp)?.name || 'موظف محذوف'}</td><td>{l.date}</td><td>{l.from || '—'}</td><td>{l.to}</td></tr>)}</Table><Modal title="تحديث العقد" open={!!draft} onClose={() => setDraft(null)}>{draft && <form className="space-y-4" onSubmit={async ev => { ev.preventDefault(); if (draft.end && draft.start && draft.end < draft.start) return; setBusy(true); const ok = await change('تحديث عقد',s.emps.find((e: any) => e.id === draft.id)?.name || '',() => { const e = s.emps.find((e: any) => e.id === draft.id); if (!e) return; if (e.end !== draft.end) s.clog.push({id:uid(),emp:e.id,date:TODAY,from:e.end,to:draft.end}); Object.assign(e,draft); }); setBusy(false); if (ok) setDraft(null); }}><F label="بداية العقد"><Inp type="date" value={draft.start} onChange={e => setDraft({...draft,start:e.target.value})} /></F><F label="نهاية العقد"><Inp type="date" min={draft.start} value={draft.end} onChange={e => setDraft({...draft,end:e.target.value})} /></F><F label="يحتاج تحقق"><input type="checkbox" checked={draft.verify} onChange={e => setDraft({...draft,verify:e.target.checked})} /></F><Submit busy={busy} /></form>}</Modal></>;
}
export function Organization() {
  const s = useStore();
  const active = s.emps.filter((e: any) => e.status !== 'inactive' && !/تجريبي|اختبار|test/i.test(e.name));
    const managers = active.filter((e: any) => e.role === 'branch_manager' || active.some((x: any) => x.mgr === e.id));
  const admin = active.filter((e: any) => e.cat === 'إدارة' && !managers.includes(e));
  const parttime = active.filter((e: any) => e.cat === 'جزئي / مقابل شهري');
  const branches = (s.cfg.branches as string[]).map((b) => ({ b, list: active.filter((e: any) => e.branch === b && e.cat === 'موظف فرع') }));
  const total = active.length;
  return <>
    <PageTitle sub={`${s.cfg.company} · ${total} موظف`}>الهيكل التنظيمي</PageTitle>
    <div className="flex flex-col items-center">
      <OrgNode tone="root" title="المالك" sub="OVE Café" icon={Landmark} />
      <Stem />
      {managers.map((m: any) => <div key={m.id} className="flex flex-col items-center"><OrgNode tone="mgr" title={m.name} sub={m.position || 'مدير الفروع'} initials={m.name.charAt(0)} badge={`يتبعه ${active.filter((x: any) => x.mgr === m.id).length}`} /><Stem /></div>)}
      <div className="hidden h-0.5 w-full max-w-5xl rounded bg-olive/60 md:block" />
    </div>
    <div className="mt-0 grid gap-5 md:grid-cols-3">
      {branches.map(({ b, list }) => {
        const am = list.filter((e: any) => isAm(e)).length;
        return <section key={b} className="flex flex-col items-center">
          <Stem />
          <div className="w-full overflow-hidden rounded-3xl border border-black/5 bg-card shadow-soft">
            <div className="hero-forest flex items-center gap-3 px-4 py-3">
              <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-white/15"><Store className="size-5" /></span>
              <div className="flex-1"><div className="font-bold">{b}</div><div className="text-xs text-white/70">{list.length} موظف · صباحي {am} · مسائي {list.length - am}</div></div>
            </div>
            <ul className="divide-y divide-black/5">
              {list.map((e: any) => <Person key={e.id} e={e} />)}
              {!list.length && <li className="p-4 text-center text-sm text-muted-foreground">لا يوجد موظفون</li>}
            </ul>
          </div>
        </section>;
      })}
    </div>
    {(admin.length > 0 || parttime.length > 0) && <div className="mt-8 grid gap-5 md:grid-cols-2">
      {[['الإدارة', admin], ['جزئي / مقابل شهري', parttime]].filter(([, l]) => (l as any[]).length).map(([t, l]) => <section key={t as string} className="overflow-hidden rounded-3xl border border-black/5 bg-card shadow-soft">
        <div className="flex items-center gap-2 border-b border-black/5 bg-accent/40 px-4 py-3 font-bold text-primary"><Users className="size-4" />{t as string} <span className="text-sm text-muted-foreground">· {(l as any[]).length}</span></div>
        <ul className="divide-y divide-black/5">{(l as any[]).map((e: any) => <Person key={e.id} e={e} />)}</ul>
      </section>)}
    </div>}
  </>;
}

const isAm = (e: any) => { const h = +String(e.shiftIn || '').slice(0, 2); return h >= 4 && h < 12; };
function Stem() { return <div className="h-6 w-0.5 bg-olive/60" />; }
function OrgNode({ title, sub, tone, icon: Icon, initials, badge }: { title: string; sub: string; tone: 'root' | 'mgr'; icon?: ComponentType<{ className?: string }>; initials?: string; badge?: string }) {
  return <div className={`flex min-w-64 items-center gap-3 rounded-3xl px-5 py-4 shadow-lift ${tone === 'root' ? 'hero-forest' : 'border border-olive/40 bg-card'}`}>
    <span className={`inline-flex size-12 items-center justify-center rounded-2xl text-lg font-bold ${tone === 'root' ? 'bg-white/15 text-white' : 'bg-primary text-primary-foreground'}`}>{Icon ? <Icon className="size-6" /> : initials}</span>
    <div className="flex-1"><div className={`font-bold ${tone === 'root' ? '' : 'text-primary'}`}>{title}</div><div className={`text-xs ${tone === 'root' ? 'text-white/70' : 'text-muted-foreground'}`}>{sub}</div></div>
    {badge && <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-primary">{badge}</span>}
  </div>;
}
function Person({ e, mgr }: { e: any; mgr?: string }) {
  const am = isAm(e);
  const hrs = e.shiftIn && e.shiftOut ? `${t12x(e.shiftIn)} ← ${t12x(e.shiftOut)}` : '';
  return <li className="flex items-center gap-3 px-4 py-3 transition hover:bg-accent/30">
    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-accent font-bold text-primary">{e.name.charAt(0)}</span>
    <div className="min-w-0 flex-1">
      <div className="truncate font-semibold">{e.name}</div>
      <div className="truncate text-xs text-muted-foreground">{[e.position || 'موظف', e.nat, mgr && `يتبع ${mgr}`].filter(Boolean).join(' · ')}</div>
    </div>
    {hrs && <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${am ? 'bg-sand text-gold' : 'bg-[#e2ebef] text-[#3a5a6e]'}`}>{am ? <Sun className="size-3" /> : <Moon className="size-3" />}<bdi dir="rtl">{hrs}</bdi></span>}
  </li>;
}
const t12x = (t: string) => { let h = +t.slice(0, 2); const m = t.slice(3, 5); const x = h >= 12 ? 'م' : 'ص'; h = h % 12 || 12; return `${h}${m && m !== '00' ? ':' + m : ''} ${x}`; };
export function Audit() {
  const s = useStore(); const [q,setQ] = useState(''); const [limit,setLimit] = useState(100);
  const list = s.log.slice().reverse().filter((l: any) => (l.a+' '+l.d+' '+(l.u || '')).includes(q));
  return <><PageTitle>سجل التتبع</PageTitle><Bar><Inp className="max-w-sm" placeholder="بحث في السجل" value={q} onChange={e => setQ(e.target.value)} /><Exports name="ove-audit" rows={[[ 'الوقت','الإجراء','التفاصيل','المستخدم' ],...list.map((l: any) => [l.t,l.a,l.d,l.u])]} /></Bar><div className="mt-4"><Table heads={['الوقت','الإجراء','التفاصيل','بواسطة']} empty={!list.length}>{list.slice(0,limit).map((l: any,i: number) => <tr key={i}><td className="whitespace-nowrap">{new Date(l.t).toLocaleString('ar-SA',{calendar:'gregory',hour12:true})}</td><td>{l.a}</td><td>{l.d}</td><td>{l.u || 'المالك'}</td></tr>)}</Table></div>{list.length > limit && <Button className="mt-4" variant="outline" onClick={() => setLimit(limit+100)}>عرض المزيد</Button>}</>;
}

type Item = { key: string; title: ReactNode; sub?: ReactNode; tag?: ReactNode; to?: '/employees' | '/contracts'; emp?: string };
/** A short list: first 5 rows, then "show all". Rows stay one line on a phone. */
function ShortList({ items, empty, first = 5 }: { items: Item[]; empty: string; first?: number }) {
  const [all, setAll] = useState(false);
  if (!items.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  const list = all ? items : items.slice(0, first);
  return (
    <>
      <ul className="divide-y divide-black/5">
        {list.map((x) => (
          <li key={x.key} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              {x.emp ? <button type="button" onClick={() => openProfile(x.emp!)} className="block max-w-full truncate text-start font-semibold hover:text-primary">{x.title}</button> : x.to ? <Link to={x.to} className="block truncate font-semibold hover:text-primary">{x.title}</Link> : <div className="truncate font-semibold">{x.title}</div>}
              {x.sub ? <div className="truncate text-xs text-muted-foreground">{x.sub}</div> : null}
            </div>
            <div className="shrink-0">{x.tag}</div>
          </li>
        ))}
      </ul>
      {items.length > first ? (
        <button onClick={() => setAll(!all)} className="mt-2 w-full rounded-xl py-2 text-sm font-semibold text-primary hover:bg-accent">
          {all ? 'عرض أقل' : `عرض الكل (${items.length})`}
        </button>
      ) : null}
    </>
  );
}

/** What needs follow-up: documents expired or ending within 30 days, contracts ending within 30 days or to check. */
function FollowUp({ hc, iq, permits, contracts }: { hc: any[]; iq: any[]; permits: any[]; contracts: any[] }) {
  const soon = (end: string) => !end || diffDays(end, TODAY) <= 30;
  const docs = [
    ...hc.filter((e) => soon(e.hcEnd)).map((e) => ({ e, type: 'الشهادة الصحية', end: e.hcEnd })),
    ...iq.filter((e) => soon(e.iqEnd)).map((e) => ({ e, type: 'الإقامة', end: e.iqEnd })),
    ...permits.map((e) => ({ e, type: 'رخصة العمل', end: e.workPermitEnd })),
  ].sort((a, b) => (a.end || '') < (b.end || '') ? -1 : 1);
  const later = hc.length + iq.length + permits.length - docs.length;
  const cons = contracts.filter((e) => e.verify || cstat(e).d <= 30).sort((a, b) => cstat(a).d - cstat(b).d);
  if (!docs.length && !cons.length) return null;
  return (
    <section className="card-soft mt-4">
      <h2 className="mb-1 flex items-center gap-2 font-bold text-primary"><ShieldAlert className="size-5 text-st-orange" />يحتاج متابعة</h2>
      <p className="mb-3 text-xs text-muted-foreground">المنتهي أو اللي ينتهي خلال 30 يوم{later > 0 ? ` · و${later} تنتهي لاحقاً (تظهر في صفحة الموظفين)` : ''}.</p>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <div className="mb-1 text-sm font-semibold">الوثائق <span className="text-muted-foreground">({docs.length})</span></div>
          <ShortList empty="ما فيه وثائق عاجلة." items={docs.map(({ e, type, end }) => ({ key: e.id + type, emp: e.id, title: e.name, sub: `${type} · ${e.branch || ''}`, to: '/employees' as const, tag: <Tag c={dstat(end).c}>{dstat(end).t}</Tag> }))} />
        </div>
        <div>
          <div className="mb-1 text-sm font-semibold">العقود <span className="text-muted-foreground">({cons.length})</span></div>
          <ShortList empty="ما فيه عقود عاجلة." items={cons.map((e) => ({ key: e.id, emp: e.id, title: e.name, sub: e.branch || e.cat || '', to: '/contracts' as const, tag: <Tag c={cstat(e).c}>{cstat(e).t}</Tag> }))} />
        </div>
      </div>
    </section>
  );
}
