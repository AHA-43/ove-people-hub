/* eslint-disable @typescript-eslint/no-explicit-any -- untyped table from the employee-app SQL (023) */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { TODAY, fmtM, monthRows } from "@/lib/engine";
import { isTestEmployee } from "@/lib/schedule-pdf";
import { monthLabel } from "@/lib/monthly-report";
import { useStore } from "@/lib/store";
import { Inp, PageTitle, Sel, Tag } from "../ui";
import { cn } from "@/lib/utils";

export type Rating = { emp_id: string; month: string; score: number; note: string; bonus?: number };
export const ratingsTable = () => (supabase.from as any)("emp_ratings");
export const SCORE_LABEL = ["", "ضعيف", "يحتاج تحسين", "جيد", "جيد جداً", "ممتاز"];

const lastMonths = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(+TODAY.slice(0, 4), +TODAY.slice(5, 7) - 1 - i, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

/** Monthly performance rating (1–5 stars + note) for every active employee, with that month's attendance as a hint. */
export function Ratings() {
  const s = useStore();
  const months = useMemo(() => lastMonths(12), []);
  const [m, setM] = useState(months[0]!);
  const [all, setAll] = useState<Rating[] | null>(null);
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await ratingsTable().select("emp_id,month,score,note,bonus").gte("month", months[months.length - 1]);
    if (error) setMissing(true);
    else setAll(data || []);
  }, [months]);
  useEffect(() => {
    load();
  }, [load]);

  const emps = (s.emps as any[]).filter((e) => e.status !== "inactive" && !isTestEmployee(e.name));
  const att = useMemo(() => {
    const out: Record<string, { late: number; mins: number; absent: number; days: number }> = {};
    for (const r of monthRows(m) as any[]) {
      if (r.absent && !r.needs) continue;
      const x = (out[r.e.id] ||= { late: 0, mins: 0, absent: 0, days: 0 });
      if (r.absent) x.absent++;
      else {
        x.days++;
        if (r.over > 0 && !(r.appr && r.appr.late)) {
          x.late++;
          x.mins += r.over;
        }
      }
    }
    return out;
  }, [m, s]); // eslint-disable-line react-hooks/exhaustive-deps

  const get = (id: string, mm = m) => all?.find((r) => r.emp_id === id && r.month === mm);
  const avg = (id: string) => {
    const six = months.slice(0, 6);
    const xs = (all || []).filter((r) => r.emp_id === id && six.includes(r.month)).map((r) => r.score);
    return xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null;
  };

  async function put(id: string, patch: Partial<Rating>) {
    const cur = get(id);
    const row = { emp_id: id, month: m, score: patch.score ?? cur?.score ?? 0, note: (patch.note ?? cur?.note ?? "").slice(0, 300), bonus: Math.max(0, Math.min(100000, patch.bonus ?? cur?.bonus ?? 0)) };
    if (!row.score) return void toast.error("اختر عدد النجوم أولاً");
    setAll((a) => [...(a || []).filter((r) => !(r.emp_id === id && r.month === m)), row]);
    const { error } = await ratingsTable().upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: "owner_id,emp_id,month" });
    if (error) {
      toast.error("تعذّر حفظ التقييم");
      load();
    }
  }

  // Suggested bonus from the rating: 5★ = 5% of basic, 4★ = 3% (an idea only; the owner decides).
  const suggest = (e: any, score: number) => Math.round((+e.salary || 0) * (score === 5 ? 0.05 : score === 4 ? 0.03 : 0));
  const done = emps.filter((e) => get(e.id)).length;
  const groups = new Map<string, any[]>();
  for (const e of emps) groups.set(e.branch || e.cat || "أخرى", [...(groups.get(e.branch || e.cat || "أخرى") || []), e]);

  return (
    <>
      <PageTitle sub="قيّم كل موظف من 1 إلى 5 كل شهر. يظهر في التقرير الشهري، ومتوسط آخر 6 أشهر يساعدك في قرارات الزيادة. المكافأة (اختيارية) تُضاف تلقائياً لراتب نفس الشهر في مسيّر الرواتب.">تقييم الأداء</PageTitle>
      {missing ? (
        <div className="card-soft text-sm text-muted-foreground">ميزة التقييم تحتاج تحديث قاعدة البيانات أولاً.</div>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <Sel aria-label="الشهر" className="max-w-48" value={m} onChange={(e) => setM(e.target.value)} options={months.map((x) => [x, monthLabel(x)] as [string, string])} />
            <Tag c={done === emps.length ? "t-g" : "t-y"}>
              تم تقييم {done} من {emps.length}
            </Tag>
          </div>
          {[...groups.entries()].map(([g, list]) => (
            <section key={g} className="card-soft mb-4">
              <h2 className="mb-2 font-bold text-primary">{g}</h2>
              <div className="divide-y divide-black/5">
                {list.map((e: any) => {
                  const r = get(e.id);
                  const a = att[e.id];
                  const av = avg(e.id);
                  return (
                    <div key={e.id} className="flex flex-wrap items-center gap-3 py-3">
                      <div className="min-w-36">
                        <div className="font-semibold">{e.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {a ? `${a.days} حضور · ${a.late} تأخير${a.mins ? ` (${fmtM(a.mins)})` : ""}${a.absent ? ` · ${a.absent} بدون سجل` : ""}` : "لا توجد بصمات"}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5" role="radiogroup" aria-label={`تقييم ${e.name}`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            role="radio"
                            aria-checked={r?.score === n}
                            aria-label={`${n} — ${SCORE_LABEL[n]}`}
                            title={SCORE_LABEL[n]}
                            onClick={() => put(e.id, { score: n })}
                            className="rounded-lg p-1 transition hover:scale-110"
                          >
                            <Star className={cn("size-6", r && n <= r.score ? "fill-gold text-gold" : "text-black/20")} />
                          </button>
                        ))}
                      </div>
                      <span className="w-20 text-xs font-medium text-muted-foreground">{r ? SCORE_LABEL[r.score] : "لم يُقيّم"}</span>
                      <Inp
                        aria-label={`ملاحظة ${e.name}`}
                        className="min-w-48 flex-1"
                        placeholder="ملاحظة (اختياري)"
                        defaultValue={r?.note || ""}
                        key={e.id + m + (r ? "r" : "")}
                        onBlur={(ev) => {
                          if (r && ev.target.value !== r.note) put(e.id, { note: ev.target.value });
                        }}
                      />
                      <div className="flex items-center gap-1">
                        <Inp
                          aria-label={`مكافأة ${e.name}`}
                          type="number"
                          min="0"
                          className="w-24"
                          placeholder="مكافأة"
                          defaultValue={r?.bonus ? String(r.bonus) : ""}
                          key={"b" + e.id + m + (r ? "r" : "")}
                          onBlur={(ev) => {
                            const v = +ev.target.value || 0;
                            if (r && v !== (r.bonus || 0)) put(e.id, { bonus: v });
                          }}
                        />
                        {r && !r.bonus && suggest(e, r.score) > 0 ? (
                          <button type="button" className="rounded-lg bg-muted px-2 py-1 text-[11px] text-primary hover:bg-black/10" onClick={() => put(e.id, { bonus: suggest(e, r.score) })}>
                            اقتراح {suggest(e, r.score)}
                          </button>
                        ) : null}
                      </div>
                      <span className="text-xs text-muted-foreground" title="متوسط آخر 6 أشهر">
                        {av !== null ? `متوسط 6 أشهر: ${av} ★` : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}
    </>
  );
}
