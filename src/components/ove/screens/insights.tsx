/* eslint-disable @typescript-eslint/no-explicit-any -- the engine works on untyped state */
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlarmClock, CalendarCheck, Radio, UserX } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/lib/store";
import { MN, TODAY, branchOn, cellOf, fmtM, monthRows, t12, dd, addD } from "@/lib/engine";
import { Kpi, PageTitle, Sel, Tag } from "../ui";
import { ReportButton } from "./report-button";
import { cn } from "@/lib/utils";

const C = { forest: "#2B4A2B", olive: "#A9B78A", sage: "#7E8B63", gold: "#B9862C", red: "#B3402F", grid: "rgba(0,0,0,0.06)" };
const tip = { contentStyle: { borderRadius: 14, border: "1px solid rgba(0,0,0,.06)", direction: "rtl" as const, fontFamily: "inherit" } };

/** Owner insights: attendance & lateness per branch for a month, daily trend, top latecomers, and who is on shift right now. */
export function Insights() {
  const s = useStore();
  const months = useMemo(() => Object.keys(s.months).sort().reverse(), [s.months]);
  const [m, setM] = useState(months[0] || TODAY.slice(0, 7));
  const rows = useMemo(() => monthRows(m), [m, s]); // eslint-disable-line react-hooks/exhaustive-deps

  const { byBranch, daily, top, kpi, wk, habit } = useMemo(() => {
    const B: Record<string, { branch: string; present: number; late: number; lateMin: number; absent: number }> = {};
    const D: Record<string, { d: string; present: number; late: number; absent: number }> = {};
    const E: Record<string, { name: string; late: number; mins: number; absent: number }> = {};
    const W = Array.from({ length: 7 }, () => ({ present: 0, late: 0 }));
    const H: Record<string, { name: string; days: number[] }> = {};
    for (const r of rows as any[]) {
      if (r.absent && !r.needs) continue; // rest day / leave
      const br = branchOn(r.e, r.d) || "بدون فرع";
      const b = (B[br] ||= { branch: br.replace("فرع ", ""), present: 0, late: 0, lateMin: 0, absent: 0 });
      const day = (D[r.d] ||= { d: r.d.slice(8), present: 0, late: 0, absent: 0 });
      const e = (E[r.e.id] ||= { name: r.e.name, late: 0, mins: 0, absent: 0 });
      if (r.absent) {
        b.absent++;
        day.absent++;
        e.absent++;
      } else {
        b.present++;
        day.present++;
        const dw = new Date(r.d + "T12:00:00").getDay();
        W[dw]!.present++;
        if (r.over > 0 && !(r.appr && r.appr.late)) {
          W[dw]!.late++;
          (H[r.e.id] ||= { name: r.e.name, days: [0, 0, 0, 0, 0, 0, 0] }).days[dw]!++;
          b.late++;
          b.lateMin += r.over;
          day.late++;
          e.late++;
          e.mins += r.over;
        }
      }
    }
    const byBranch = Object.values(B).sort((a, b) => b.present - a.present);
    const daily = Object.values(D).sort((a, b) => (a.d < b.d ? -1 : 1));
    const top = Object.values(E)
      .filter((x) => x.late || x.absent)
      .sort((a, b) => b.mins - a.mins || b.absent - a.absent)
      .slice(0, 8);
    const tot = byBranch.reduce((t, b) => ({ p: t.p + b.present, l: t.l + b.late, lm: t.lm + b.lateMin, a: t.a + b.absent }), { p: 0, l: 0, lm: 0, a: 0 });
    const rate = tot.p ? Math.round(((tot.p - tot.l) / tot.p) * 100) : 0;
    const wk = W.map((x, i) => ({ day: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"][i]!, late: x.late, rate: x.present ? Math.round((x.late / x.present) * 100) : 0 }));
    // A habit = the same weekday at least 3 times in the month.
    const habit = Object.values(H)
      .map((h) => {
        const mx = Math.max(...h.days);
        return { name: h.name, n: mx, day: wk[h.days.indexOf(mx)]!.day };
      })
      .filter((h) => h.n >= 3)
      .sort((a, b) => b.n - a.n)
      .slice(0, 6);
    return { byBranch, daily, top, kpi: { ...tot, rate }, wk, habit };
  }, [rows]);

  const label = (x: string) => `${MN[+x.slice(5, 7) - 1]} ${x.slice(0, 4)}`;
  return (
    <>
      <PageTitle sub="من بيانات جهاز البصمة المستوردة. التأخير بعد فترة السماح، والاستئذان المعتمد لا يُحسب.">لوحة المؤشرات</PageTitle>
      <OnShiftNow />
      <div className="mb-4 mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-primary">أداء الحضور</h2>
        <div className="flex flex-wrap items-center gap-2">
          {months.length ? (
            <Sel aria-label="الشهر" className="max-w-48" value={m} onChange={(e) => setM(e.target.value)} options={months.map((x) => [x, label(x)] as [string, string])} />
          ) : null}
          <ReportButton month={m} />
        </div>
      </div>
      {!rows.length ? (
        <div className="card-soft text-sm text-muted-foreground">ما فيه بيانات بصمة مستوردة لهذا الشهر بعد.</div>
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi icon={CalendarCheck} tone="forest" n={kpi.p} label="أيام حضور" />
            <Kpi icon={AlarmClock} tone="gold" n={kpi.l} label="مرات تأخير" hint={kpi.lm ? `المجموع ${fmtM(kpi.lm)}` : undefined} />
            <Kpi icon={UserX} tone="red" n={kpi.a} label="أيام بدون سجل" hint="للمراجعة" />
            <Kpi tone="forest" n={`${kpi.rate}%`} label="نسبة الالتزام بالوقت" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card-soft">
              <h3 className="mb-3 font-bold">حسب الفرع</h3>
              <div className="h-64" dir="ltr">
                <ResponsiveContainer>
                  <BarChart data={byBranch} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={C.grid} />
                    <XAxis dataKey="branch" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                    <Tooltip {...tip} cursor={{ fill: "rgba(169,183,138,.15)" }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="present" name="حضور" fill={C.forest} radius={[6, 6, 0, 0]} />
                    <Bar dataKey="late" name="تأخير" fill={C.gold} radius={[6, 6, 0, 0]} />
                    <Bar dataKey="absent" name="بدون سجل" fill={C.red} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <table className="mt-3 w-full text-sm">
                <tbody>
                  {byBranch.map((b) => (
                    <tr key={b.branch} className="border-t border-black/5">
                      <td className="py-2 font-medium">{b.branch}</td>
                      <td className="py-2 text-muted-foreground">تأخير {b.lateMin ? fmtM(b.lateMin) : "—"}</td>
                      <td className="py-2 text-end">
                        <Tag c={b.present && b.late / b.present > 0.2 ? "t-r" : b.late ? "t-y" : "t-g"}>
                          {b.present ? Math.round(((b.present - b.late) / b.present) * 100) : 0}% بالوقت
                        </Tag>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section className="card-soft">
              <h3 className="mb-3 font-bold">يوماً بيوم</h3>
              <div className="h-64" dir="ltr">
                <ResponsiveContainer>
                  <LineChart data={daily} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={C.grid} />
                    <XAxis dataKey="d" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                    <Tooltip {...tip} labelFormatter={(d) => `يوم ${d}`} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line type="monotone" dataKey="present" name="حضور" stroke={C.forest} strokeWidth={2.5} dot={false} />
                    <Line type="monotone" dataKey="late" name="تأخير" stroke={C.gold} strokeWidth={2.5} dot={false} />
                    <Line type="monotone" dataKey="absent" name="بدون سجل" stroke={C.red} strokeWidth={2} strokeDasharray="4 3" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
          <section className="card-soft mt-4">
            <h3 className="mb-3 font-bold">الأكثر تأخيراً وغياباً هذا الشهر</h3>
            {!top.length ? (
              <p className="text-sm text-muted-foreground">ما فيه تأخير ولا غياب. شهر ممتاز 🌿</p>
            ) : (
              <ul className="space-y-2">
                {top.map((x, i) => {
                  const max = top[0]?.mins || 1;
                  return (
                    <li key={x.name} className="flex items-center gap-3 text-sm">
                      <span className="w-5 text-muted-foreground tabular-nums">{i + 1}</span>
                      <span className="w-32 truncate font-medium">{x.name}</span>
                      <span className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <span className="absolute inset-y-0 start-0 rounded-full bg-gold" style={{ width: `${Math.max(4, (x.mins / max) * 100)}%` }} />
                      </span>
                      <span className="w-40 text-end text-xs text-muted-foreground">
                        {x.late} تأخير · {x.mins ? fmtM(x.mins) : "0د"}
                        {x.absent ? ` · ${x.absent} بدون سجل` : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <section className="card-soft mt-4">
            <h3 className="mb-1 font-bold">التأخير حسب اليوم</h3>
            <p className="mb-3 text-xs text-muted-foreground">أي يوم في الأسبوع يكثر فيه التأخير (عدد مرات التأخير).</p>
            <div className="h-48" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={wk}>
                  <CartesianGrid stroke={C.grid} vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={28} />
                  <Tooltip {...tip} formatter={(v: number, _n: string, p: any) => [`${v} مرة (${p.payload.rate}% من أيام الحضور)`, "التأخير"]} />
                  <Bar dataKey="late" fill={C.gold} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {habit.length ? (
              <div className="mt-3 rounded-2xl bg-st-orange-soft p-3 text-sm">
                <div className="mb-1 font-semibold text-st-orange">أنماط متكررة (نفس اليوم 3 مرات أو أكثر)</div>
                <ul className="list-inside list-disc text-muted-foreground">
                  {habit.map((h) => (
                    <li key={h.name}>
                      {h.name} يتأخر غالباً يوم {h.day} ({h.n} مرات)
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        </>
      )}
    </>
  );
}

/** Who should be working right now (from the schedule), grouped by branch, refreshed every minute. */
function OnShiftNow() {
  const s = useStore();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  // Live app punches (today and last night) + who has a registered phone, refreshed every minute.
  const [live, setLive] = useState<Record<string, { kind: string; ts: string }>>({});
  const [phones, setPhones] = useState<Set<string>>(new Set());
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const since = addD(TODAY, -1);
      const [{ data: ps }, { data: ks }] = await Promise.all([
        (supabase.from as any)("app_punches").select("emp_id,kind,local_ts,d").eq("ok", true).eq("cancelled", false).gte("d", since).order("local_ts"),
        (supabase.from as any)("punch_keys").select("emp_id"),
      ]);
      if (!alive) return;
      const m: Record<string, { kind: string; ts: string }> = {};
      for (const p of (ps || []) as { emp_id: string; kind: string; local_ts: string }[]) if (p.kind) m[p.emp_id] = { kind: p.kind, ts: p.local_ts };
      setLive(m);
      setPhones(new Set(((ks || []) as { emp_id: string }[]).map((k) => k.emp_id)));
    };
    load().catch(() => {});
    const t = setInterval(() => load().catch(() => {}), 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  const groups = useMemo(() => {
    const out: Record<string, { id: string; name: string; to: string; from: string; left: number; started: number }[]> = {};
    const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
    for (const e of s.emps as any[]) {
      if (e.status === "inactive") continue;
      for (const D of [addD(TODAY, -1), TODAY]) {
        const c = cellOf(e, D);
        if (!c || c.t !== "shift" || !c.in || !c.out) continue;
        const S0 = dd(D);
        S0.setHours(0, mins(c.in), 0, 0);
        const E0 = dd(D);
        E0.setHours(0, mins(c.out), 0, 0);
        if (E0 <= S0) E0.setDate(E0.getDate() + 1);
        if (now >= S0 && now < E0) {
          const br = c.br || branchOn(e, D) || "بدون فرع";
          (out[br] ||= []).push({ id: e.id, name: e.name, from: c.in, to: c.out, left: Math.round((+E0 - +now) / 6e4), started: Math.round((+now - +S0) / 6e4) });
        }
      }
    }
    return Object.entries(out).sort((a, b) => a[0].localeCompare(b[0], "ar"));
  }, [s, now]);
  const total = groups.reduce((t, [, l]) => t + l.length, 0);
  return (
    <section className="hero-forest relative overflow-hidden rounded-3xl p-5 text-white shadow-lift">
      <div className="mb-4 flex items-center gap-3">
        <span className="relative inline-flex size-10 items-center justify-center rounded-2xl bg-white/10">
          <Radio className="size-5 text-olive" />
          <span className="absolute -end-0.5 -top-0.5 size-3 animate-ping rounded-full bg-olive/70" />
        </span>
        <div>
          <h2 className="text-lg font-bold">على رأس العمل الحين</h2>
          <p className="text-xs text-white/60">
            {total} موظف حسب الجدول · {now.toLocaleTimeString("ar-SA", { hour: "numeric", minute: "2-digit" })}
          </p>
        </div>
      </div>
      {!groups.length ? (
        <p className="text-sm text-white/70">ما فيه أحد مجدول في هالوقت.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {groups.map(([br, list]) => (
            <div key={br} className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-bold">{br}</span>
                <span className="rounded-full bg-olive px-2 py-0.5 text-xs font-bold text-forest-deep">{list.length}</span>
              </div>
              <ul className="space-y-1.5">
                {list
                  .sort((a, b) => a.left - b.left)
                  .map((x) => (
                    <li key={x.name} className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate">{x.name}</span>
                        <LiveTag p={live[x.id]} hasPhone={phones.has(x.id)} started={x.started} />
                      </span>
                      <span className={cn("shrink-0 text-[11px]", x.left <= 60 ? "text-olive" : "text-white/55")}>
                        {t12(x.from)} – {t12(x.to)}
                        {x.left <= 60 ? ` · باقي ${x.left}د` : ""}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      <p className="mt-3 text-[11px] text-white/45">حسب جدول الدوام. حالة البصمة مباشرة لمن سجّل جواله في بصمة التطبيق، وبصمات الجهاز تظهر بعد استيراد ملفه.</p>
    </section>
  );
}

/** Live status from app punches: in / on break / out, or "not punched" for a registered phone 10+ minutes into the shift. */
function LiveTag({ p, hasPhone, started }: { p: { kind: string; ts: string } | undefined; hasPhone: boolean; started: number }) {
  const at = (ts: string) => t12(ts.slice(11, 16));
  if (p?.kind === "in" || p?.kind === "break_end") return <span className="shrink-0 rounded-full bg-olive/25 px-1.5 text-[10px] text-olive">✓ {at(p.ts)}</span>;
  if (p?.kind === "break_start") return <span className="shrink-0 rounded-full bg-gold/30 px-1.5 text-[10px] text-sand">☕ استراحة</span>;
  if (p?.kind === "out") return <span className="shrink-0 rounded-full bg-white/10 px-1.5 text-[10px] text-white/60">خرج {at(p.ts)}</span>;
  if (hasPhone && started >= 10) return <span className="shrink-0 rounded-full bg-st-red/40 px-1.5 text-[10px] text-white">لم يبصم</span>;
  return null;
}
