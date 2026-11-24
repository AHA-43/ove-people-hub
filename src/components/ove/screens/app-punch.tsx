/* eslint-disable @typescript-eslint/no-explicit-any -- untyped tables from the employee-app SQL (024) */
import { useCallback, useEffect, useState } from "react";
import { Crosshair, Fingerprint, MapPin, Smartphone, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/lib/store";
import { Inp, PageTitle, Tag } from "../ui";
import { cn } from "@/lib/utils";

type Geo = { branch: string; lat: number | null; lng: number | null; radius_m: number; app_punch: boolean; window_before: number; window_after: number };
type Key = { emp_id: string; device: string; created_at: string };
type AppPunch = { id: string; emp_id: string; at: string; local_ts: string; distance: number | null; accuracy: number | null; ok: boolean; reason: string; cancelled: boolean; kind: string | null; device: string | null };
const KIND: Record<string, string> = { in: "دخول", out: "خروج", break_start: "بداية استراحة", break_end: "نهاية استراحة" };
const T = (t: string) => (supabase.from as any)(t);
const REASON: Record<string, string> = { OUTSIDE: "خارج الفرع", LOW_ACCURACY: "إشارة موقع ضعيفة", WINDOW_BEFORE: "قبل فترة البصمة", WINDOW_AFTER: "بعد فترة البصمة", WINDOW_NONE: "بدون دوام" };

/** Extracts coordinates from a pasted Google Maps link or "lat, lng" text. */
export function parseLatLng(s: string): [number, number] | null {
  const t = decodeURIComponent(s || "");
  const pats = [/@(-?\d+\.\d+),(-?\d+\.\d+)/, /[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /^\s*(-?\d+\.\d+)\s*[, ]\s*(-?\d+\.\d+)\s*$/];
  for (const p of pats) {
    const m = t.match(p);
    if (m) {
      const lat = +m[1]!, lng = +m[2]!;
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return [lat, lng];
    }
  }
  return null;
}

export function AppPunch() {
  const s = useStore();
  const nameOf = (id: string) => s.emps.find((e: any) => e.id === id)?.name || id;
  const [geo, setGeo] = useState<Record<string, Geo>>({});
  const [keys, setKeys] = useState<Key[]>([]);
  const [log, setLog] = useState<AppPunch[]>([]);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    const [g, k, l] = await Promise.all([
      T("branch_geo").select("branch,lat,lng,radius_m,app_punch,window_before,window_after"),
      T("punch_keys").select("emp_id,device,created_at"),
      T("app_punches").select("id,emp_id,at,local_ts,distance,accuracy,ok,reason,cancelled,kind,device").order("at", { ascending: false }).limit(150),
    ]);
    if (g.error) return setMissing(true);
    setGeo(Object.fromEntries((g.data || []).map((x: Geo) => [x.branch, x])));
    setKeys(k.data || []);
    setLog(l.data || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const cur = (b: string): Geo => geo[b] || { branch: b, lat: null, lng: null, radius_m: 100, app_punch: false, window_before: 60, window_after: 120 };
  async function save(b: string, patch: Partial<Geo>) {
    const row = { ...cur(b), ...patch, updated_at: new Date().toISOString() };
    if (row.app_punch && (row.lat == null || row.lng == null)) return void toast.error("حدّد موقع الفرع أولاً");
    setGeo((g) => ({ ...g, [b]: row }));
    const { error } = await T("branch_geo").upsert(row, { onConflict: "owner_id,branch" });
    if (error) {
      toast.error("تعذّر الحفظ");
      load();
    } else toast.success("تم الحفظ");
  }
  function fromLink(b: string) {
    const p = parseLatLng(links[b] || "");
    if (!p) return void toast.error("ما قدرت أقرأ الموقع من الرابط. انسخ الرابط من خرائط قوقل بعد ما تضغط مطوّلاً على مكان الفرع.");
    save(b, { lat: p[0], lng: p[1] });
  }
  function here(b: string) {
    if (!navigator.geolocation) return void toast.error("المتصفح ما يدعم الموقع");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (pos.coords.accuracy > 80) toast.warning(`دقة الموقع ${Math.round(pos.coords.accuracy)} متر. الأفضل تحفظه وأنت داخل الفرع.`);
        save(b, { lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) });
      },
      () => toast.error("ما قدرت أحدد موقعك. اسمح للمتصفح بالموقع."),
      { enableHighAccuracy: true, timeout: 20000 },
    );
  }
  async function resetPhone(k: Key) {
    if (!window.confirm(`إلغاء ربط جوال ${nameOf(k.emp_id)}؟ يقدر بعدها يربط جواله الجديد من التطبيق.`)) return;
    const { error } = await T("punch_keys").delete().eq("emp_id", k.emp_id);
    if (error) toast.error("تعذّر الإلغاء");
    load();
  }
  async function cancel(p: AppPunch) {
    if (!window.confirm(`إلغاء بصمة ${nameOf(p.emp_id)} الساعة ${p.local_ts.slice(11)}؟ تنحذف من سجل الحضور.`)) return;
    const { error } = await (supabase.rpc as any)("hr_cancel_app_punch", { p_id: p.id });
    if (error) toast.error("تعذّر الإلغاء");
    load();
  }

  if (missing) return <><PageTitle>بصمة التطبيق</PageTitle><div className="card-soft text-sm text-muted-foreground">الميزة تحتاج تحديث قاعدة البيانات أولاً.</div></>;
  return (
    <>
      <PageTitle sub="الموظف يبصم من جواله بضغطة وحدة وهو داخل الفرع. كل موظف يربط جواله مرة وحدة بدون بصمة إصبع أو وجه، والنظام يتأكد من الجوال المسجّل ومن موقعه. البصمة تنضاف لسجل الحضور مثل جهاز البصمة.">بصمة التطبيق</PageTitle>

      <div className="grid gap-4 md:grid-cols-3">
        {(s.cfg.branches as string[]).map((b) => {
          const g = cur(b);
          const set = g.lat != null && g.lng != null;
          return (
            <section key={b} className={cn("card-soft space-y-3", g.app_punch && "ring-2 ring-olive")}>
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-bold text-primary"><MapPin className="size-5" />{b}</h2>
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={g.app_punch} onChange={(e) => save(b, { app_punch: e.target.checked })} />
                  {g.app_punch ? <Tag c="t-g">مفعّلة</Tag> : <Tag>متوقفة</Tag>}
                </label>
              </div>
              {set ? (
                <a className="block text-xs text-primary underline" dir="ltr" target="_blank" rel="noreferrer" href={`https://maps.google.com/?q=${g.lat},${g.lng}`}>
                  {g.lat?.toFixed(5)}, {g.lng?.toFixed(5)} · فتح في الخريطة
                </a>
              ) : (
                <p className="text-xs text-st-orange">الموقع غير محدد</p>
              )}
              <div className="flex gap-2">
                <Inp aria-label={`رابط موقع ${b}`} placeholder="الصق رابط خرائط قوقل" value={links[b] || ""} onChange={(e) => setLinks({ ...links, [b]: e.target.value })} />
                <Button size="sm" variant="outline" onClick={() => fromLink(b)}>حفظ</Button>
              </div>
              <Button size="sm" variant="outline" className="w-full" onClick={() => here(b)}>
                <Crosshair />
                أنا في الفرع الحين: استخدم موقعي
              </Button>
              <label className="flex items-center gap-2 text-sm">
                المسافة المسموحة
                <Inp aria-label="المسافة بالمتر" type="number" min={20} max={2000} className="w-24" defaultValue={g.radius_m} key={b + g.radius_m}
                  onBlur={(e) => { const v = Math.max(20, Math.min(2000, +e.target.value || 100)); if (v !== g.radius_m) save(b, { radius_m: v }); }} />
                متر
              </label>
              <div className="rounded-xl bg-muted/60 p-3 text-sm">
                <div className="mb-2 font-semibold text-primary">فترة البصمة</div>
                <label className="mb-2 flex items-center gap-2">
                  تفتح قبل بداية الدوام بـ
                  <Inp aria-label="دقائق قبل الدوام" type="number" min={0} max={180} className="w-20" defaultValue={g.window_before} key={b + "wb" + g.window_before}
                    onBlur={(e) => { const v = Math.max(0, Math.min(180, Math.round(+e.target.value || 0))); if (v !== g.window_before) save(b, { window_before: v }); }} />
                  دقيقة
                </label>
                <label className="flex items-center gap-2">
                  وتقفل بعد نهاية الدوام بـ
                  <Inp aria-label="دقائق بعد الدوام" type="number" min={0} max={300} className="w-20" defaultValue={g.window_after} key={b + "wa" + g.window_after}
                    onBlur={(e) => { const v = Math.max(0, Math.min(300, Math.round(+e.target.value || 0))); if (v !== g.window_after) save(b, { window_after: v }); }} />
                  دقيقة
                </label>
                <p className="mt-2 text-xs text-muted-foreground">خارج هالفترة التطبيق يرفض البصمة. الموظف اللي نسي يبصم تعدّل له أنت من الحضور.</p>
              </div>
            </section>
          );
        })}
      </div>

      <section className="card-soft mt-6">
        <h2 className="mb-3 flex items-center gap-2 font-bold text-primary"><Smartphone className="size-5" />الجوالات المربوطة ({keys.length})</h2>
        {!keys.length ? <p className="text-sm text-muted-foreground">ما ربط أحد جواله بعد.</p> : (
          <ul className="divide-y divide-black/5 text-sm">
            {keys.map((k) => (
              <li key={k.emp_id} className="flex items-center gap-3 py-2">
                <span className="font-medium">{nameOf(k.emp_id)}</span>
                <span className="truncate text-xs text-muted-foreground" dir="ltr">{(k.device.match(/iPhone|Android[^;)]*|Mobile/)?.[0]) || "جوال"} · {k.created_at.slice(0, 10)}</span>
                <Button size="sm" variant="ghost" className="ms-auto" onClick={() => resetPhone(k)}><Trash2 />إلغاء الربط</Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card-soft mt-6">
        <h2 className="mb-3 flex items-center gap-2 font-bold text-primary"><Fingerprint className="size-5" />آخر بصمات التطبيق</h2>
        {!log.length ? <p className="text-sm text-muted-foreground">لا توجد بصمات من التطبيق بعد.</p> : (
          <table className="w-full text-sm">
            <thead><tr className="text-muted-foreground"><th className="py-2 text-start">الموظف</th><th>النوع</th><th>الجوال</th><th>الوقت</th><th>المسافة</th><th>الحالة</th><th /></tr></thead>
            <tbody>
              {log.map((p) => (
                <tr key={p.id} className={cn("border-t border-black/5", p.cancelled && "opacity-50")}>
                  <td className="py-2 font-medium">{nameOf(p.emp_id)}</td>
                  <td className="text-center">{p.kind ? <Tag c={p.kind === "in" ? "t-g" : p.kind === "out" ? "t-m" : "t-y"}>{KIND[p.kind] || p.kind}</Tag> : "—"}</td>
                  <td className="text-center text-xs text-muted-foreground" dir="ltr">{p.device || "—"}</td>
                  <td className="text-center" dir="ltr">{p.local_ts.replace("T", " ")}</td>
                  <td className="text-center">{p.distance != null ? `${Math.round(p.distance)} م` : "—"}{p.accuracy ? <span className="text-xs text-muted-foreground"> ±{Math.round(p.accuracy)}</span> : null}</td>
                  <td className="text-center">{p.cancelled ? <Tag>ملغاة</Tag> : p.ok ? <Tag c="t-g">مقبولة</Tag> : <Tag c="t-r">مرفوضة: {REASON[p.reason] || p.reason}</Tag>}</td>
                  <td className="text-end">{p.ok && !p.cancelled ? <Button size="sm" variant="ghost" onClick={() => cancel(p)}><Undo2 />إلغاء</Button> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <AppVsDevice />
    </>
  );
}

const tm = (ts: string) => ts.slice(11, 16);
const toMin = (ts: string) => Date.UTC(+ts.slice(0, 4), +ts.slice(5, 7) - 1, +ts.slice(8, 10), +ts.slice(11, 13), +ts.slice(14, 16)) / 60000;

/** Trial check: the app's punches next to the old device's for the same day (last 14 days), with the gap in minutes. */
function AppVsDevice() {
  const s = useStore();
  const [rows, setRows] = useState<{ emp_id: string; d: string; local_ts: string }[] | null>(null);
  useEffect(() => {
    const from = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
    (supabase.from as any)("app_punches") // eslint-disable-line @typescript-eslint/no-explicit-any
      .select("emp_id,d,local_ts,reason")
      .eq("ok", true)
      .eq("cancelled", false)
      .gte("d", from)
      .order("local_ts", { ascending: false })
      .then(({ data }: { data: { emp_id: string; d: string; local_ts: string; reason: string }[] | null }) =>
        setRows((data || []).filter((r) => r.reason !== "MANUAL")),
      );
  }, []);
  if (!rows?.length) return null;
  const byDay = new Map<string, string[]>();
  for (const r of rows) byDay.set(`${r.emp_id}|${r.d}`, [...(byDay.get(`${r.emp_id}|${r.d}`) || []), r.local_ts]);
  const nameOf = (id: string) => (s.emps as any[]).find((e) => e.id === id)?.name || id; // eslint-disable-line @typescript-eslint/no-explicit-any
  const lines = [...byDay.entries()].map(([k, app]) => {
    const all: string[] = (s.att as any)[k]?.p || []; // eslint-disable-line @typescript-eslint/no-explicit-any
    const appSet = new Set(app);
    const dev = all.filter((x) => !appSet.has(x)).sort();
    const gaps = dev.length ? app.map((a) => Math.min(...dev.map((d) => Math.abs(toMin(a) - toMin(d))))) : [];
    return { k, emp: k.split("|")[0]!, d: k.split("|")[1]!, app: [...app].sort(), dev, worst: gaps.length ? Math.max(...gaps) : null };
  });
  const compared = lines.filter((l) => l.worst !== null);
  const ok = compared.filter((l) => l.worst! <= 5).length;
  return (
    <section className="card-soft mt-6">
      <h2 className="mb-1 font-bold text-primary">مقارنة التطبيق مع جهاز البصمة</h2>
      <p className="mb-3 text-xs text-muted-foreground">
        خلال فترة التجربة: لكل يوم بصم فيه الموظف من التطبيق، بصمات الجهاز لنفس اليوم (بعد استيراد ملفه) وأكبر فرق بالدقائق.
        {compared.length ? ` متطابق (فرق 5 دقائق أو أقل) في ${ok} من ${compared.length} يوم.` : " ما فيه أيام فيها بيانات من الجهاز بعد."}
      </p>
      <div className="overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th>الموظف</th>
              <th>اليوم</th>
              <th>التطبيق</th>
              <th>الجهاز</th>
              <th>الفرق</th>
            </tr>
          </thead>
          <tbody>
            {lines.slice(0, 60).map((l) => (
              <tr key={l.k}>
                <td className="font-medium">{nameOf(l.emp)}</td>
                <td className="whitespace-nowrap">{l.d}</td>
                <td dir="ltr" className="whitespace-nowrap text-start">{l.app.map(tm).join(" · ")}</td>
                <td dir="ltr" className="whitespace-nowrap text-start">{l.dev.length ? l.dev.map(tm).join(" · ") : "—"}</td>
                <td>
                  {l.worst === null ? (
                    <span className="text-xs text-muted-foreground">لا توجد بيانات من الجهاز</span>
                  ) : (
                    <Tag c={l.worst <= 5 ? "t-g" : "t-o"}>{l.worst} د</Tag>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
