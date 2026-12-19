/* eslint-disable @typescript-eslint/no-explicit-any -- untyped tables from the employee-app SQL (024) */
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Crosshair, Download, Fingerprint, MapPin, Smartphone, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { exportRows } from "@/lib/hr";
import { useStore } from "@/lib/store";
import { Inp, PageTitle, Tag } from "../ui";
import { Exports } from "./shared";
import { cn } from "@/lib/utils";
import { cellOf, graceOf, t12 } from "@/lib/engine";
import { isTestEmployee } from "@/lib/schedule-pdf";

type Geo = {
  branch: string;
  lat: number | null;
  lng: number | null;
  radius_m: number;
  app_punch: boolean;
  window_before: number;
  window_after: number;
};
type Key = { emp_id: string; device: string; created_at: string };
type AppPunch = {
  id: string;
  emp_id: string;
  at: string;
  local_ts: string;
  distance: number | null;
  accuracy: number | null;
  ok: boolean;
  reason: string;
  cancelled: boolean;
  kind: string | null;
  device: string | null;
};
const KIND: Record<string, string> = {
  in: "دخول",
  out: "خروج",
  break_start: "بداية استراحة",
  break_end: "نهاية استراحة",
};
const T = (t: string) => (supabase.from as any)(t);
const REASON: Record<string, string> = {
  OUTSIDE: "خارج الفرع",
  LOW_ACCURACY: "إشارة موقع ضعيفة",
  WINDOW_BEFORE: "قبل فترة البصمة",
  WINDOW_AFTER: "بعد فترة البصمة",
  WINDOW_NONE: "بدون دوام",
};

/** Extracts coordinates from a pasted Google Maps link or "lat, lng" text. */
export function parseLatLng(s: string): [number, number] | null {
  const t = decodeURIComponent(s || "");
  const pats = [
    /@(-?\d+\.\d+),(-?\d+\.\d+)/,
    /[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/,
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
    /^\s*(-?\d+\.\d+)\s*[, ]\s*(-?\d+\.\d+)\s*$/,
  ];
  for (const p of pats) {
    const m = t.match(p);
    if (m) {
      const lat = +m[1]!,
        lng = +m[2]!;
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
  const [fBranch, setFBranch] = useState("");
  const [fEmp, setFEmp] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [fDate, setFDate] = useState("");

  const empOf = useCallback((id: string) => s.emps.find((e: any) => e.id === id), [s.emps]);
  const filteredLog = useMemo(() => {
    return log.filter((p) => {
      const e = empOf(p.emp_id);
      if (fBranch && (e?.branch || "") !== fBranch) return false;
      if (fEmp && p.emp_id !== fEmp) return false;
      if (fDate && !String(p.local_ts || p.at || "").startsWith(fDate)) return false;
      if (fStatus === "ok" && !(p.ok && !p.cancelled)) return false;
      if (fStatus === "rejected" && !(!p.ok && !p.cancelled)) return false;
      if (fStatus === "cancelled" && !p.cancelled) return false;
      return true;
    });
  }, [log, fBranch, fEmp, fStatus, fDate, empOf]);

  const load = useCallback(async () => {
    const [g, k, l] = await Promise.all([
      T("branch_geo").select("branch,lat,lng,radius_m,app_punch,window_before,window_after"),
      T("punch_keys").select("emp_id,device,created_at"),
      T("app_punches")
        .select("id,emp_id,at,local_ts,distance,accuracy,ok,reason,cancelled,kind,device")
        .order("at", { ascending: false })
        .limit(500),
    ]);
    if (g.error) return setMissing(true);
    setGeo(Object.fromEntries((g.data || []).map((x: Geo) => [x.branch, x])));
    setKeys(k.data || []);
    setLog(l.data || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const cur = (b: string): Geo =>
    geo[b] || {
      branch: b,
      lat: null,
      lng: null,
      radius_m: 100,
      app_punch: false,
      window_before: 60,
      window_after: 120,
    };
  async function save(b: string, patch: Partial<Geo>) {
    const row = { ...cur(b), ...patch, updated_at: new Date().toISOString() };
    if (row.app_punch && (row.lat == null || row.lng == null))
      return void toast.error("حدّد موقع الفرع أولاً");
    setGeo((g) => ({ ...g, [b]: row }));
    const { error } = await T("branch_geo").upsert(row, { onConflict: "owner_id,branch" });
    if (error) {
      toast.error("تعذّر الحفظ");
      load();
    } else toast.success("تم الحفظ");
  }
  function fromLink(b: string) {
    const p = parseLatLng(links[b] || "");
    if (!p)
      return void toast.error(
        "ما قدرت أقرأ الموقع من الرابط. انسخ الرابط من خرائط قوقل بعد ما تضغط مطوّلاً على مكان الفرع.",
      );
    save(b, { lat: p[0], lng: p[1] });
  }
  function here(b: string) {
    if (!navigator.geolocation) return void toast.error("المتصفح ما يدعم الموقع");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (pos.coords.accuracy > 80)
          toast.warning(
            `دقة الموقع ${Math.round(pos.coords.accuracy)} متر. الأفضل تحفظه وأنت داخل الفرع.`,
          );
        save(b, { lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) });
      },
      () => toast.error("ما قدرت أحدد موقعك. اسمح للمتصفح بالموقع."),
      { enableHighAccuracy: true, timeout: 20000 },
    );
  }
  async function resetPhone(k: Key) {
    if (
      !window.confirm(
        `إلغاء ربط جوال ${nameOf(k.emp_id)}؟ يقدر بعدها يربط جواله الجديد من التطبيق.`,
      )
    )
      return;
    const { error } = await T("punch_keys").delete().eq("emp_id", k.emp_id);
    if (error) toast.error("تعذّر الإلغاء");
    load();
  }
  async function cancel(p: AppPunch) {
    if (
      !window.confirm(
        `إلغاء بصمة ${nameOf(p.emp_id)} الساعة ${p.local_ts.slice(11)}؟ تنحذف من سجل الحضور.`,
      )
    )
      return;
    const { error } = await (supabase.rpc as any)("hr_cancel_app_punch", { p_id: p.id });
    if (error) toast.error("تعذّر الإلغاء");
    load();
  }

  const [exporting, setExporting] = useState(false);

  async function exportAllAppPunches(xlsx = true) {
    setExporting(true);
    try {
      const all: AppPunch[] = [];
      let from = 0;
      const step = 1000;
      while (true) {
        const { data, error } = await T("app_punches")
          .select("id,emp_id,at,local_ts,distance,accuracy,ok,reason,cancelled,kind,device")
          .order("at", { ascending: false })
          .range(from, from + step - 1);
        if (error) throw error;
        const chunk = (data || []) as AppPunch[];
        all.push(...chunk);
        if (chunk.length < step) break;
        from += step;
      }
      const rows = [
        ["الموظف", "الفرع", "النوع", "الجوال", "الوقت", "المسافة (م)", "الدقة (م)", "الحالة"],
        ...all.map((p) => [
          nameOf(p.emp_id),
          empOf(p.emp_id)?.branch || "—",
          (p.kind && KIND[p.kind]) || p.kind || "—",
          p.device || "—",
          p.local_ts || p.at || "—",
          p.distance == null ? "—" : Math.round(p.distance),
          p.accuracy == null ? "—" : Math.round(p.accuracy),
          p.cancelled
            ? "ملغاة"
            : p.ok
              ? p.reason === "MANUAL"
                ? "يدوية"
                : "مقبولة"
              : REASON[p.reason] || p.reason || "مرفوضة",
        ]),
      ];
      exportRows(`ove-all-app-punches-${new Date().toISOString().slice(0, 10)}`, rows, xlsx);
      toast.success(`تم تصدير ${all.length} بصمة من التطبيق`);
    } catch {
      toast.error("تعذّر تصدير بصمات التطبيق");
    } finally {
      setExporting(false);
    }
  }

  function exportAllPunches(xlsx = true) {
    const attEntries = Object.values((s.att || {}) as Record<string, any>).sort((a, b) =>
      String(b.d || "").localeCompare(String(a.d || "")) ||
      nameOf(a.e).localeCompare(nameOf(b.e)),
    );
    const rows = [
      ["الموظف", "الفرع", "التاريخ", "عدد البصمات", "جميع البصمات", "دخول يدوي", "خروج يدوي"],
      ...attEntries.map((r) => [
        nameOf(r.e),
        empOf(r.e)?.branch || "—",
        r.d || "—",
        (r.p || []).length,
        (r.p || []).map((t: string) => t.replace("T", " ")).join(" | ") || "—",
        r.man?.in ? String(r.man.in).replace("T", " ") : "—",
        r.man?.out ? String(r.man.out).replace("T", " ") : "—",
      ]),
    ];
    exportRows(`ove-all-punches-${new Date().toISOString().slice(0, 10)}`, rows, xlsx);
    toast.success(`تم تصدير ${attEntries.length} سجل بصمة`);
  }

  if (missing)
    return (
      <>
        <PageTitle>بصمة التطبيق</PageTitle>
        <div className="card-soft text-sm text-muted-foreground">
          الميزة تحتاج تحديث قاعدة البيانات أولاً.
        </div>
      </>
    );
  return (
    <>
      <PageTitle sub="الموظف يبصم من جواله بضغطة وحدة وهو داخل الفرع. كل موظف يربط جواله مرة وحدة بدون بصمة إصبع أو وجه، والنظام يتأكد من الجوال المسجّل ومن موقعه. البصمة تنضاف لسجل الحضور مثل جهاز البصمة.">
        بصمة التطبيق
      </PageTitle>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button disabled={exporting} onClick={() => exportAllAppPunches(true)}>
          <Download />
          {exporting ? "جاري التصدير…" : "تصدير كل بصمات التطبيق (Excel)"}
        </Button>
        <Button variant="outline" disabled={exporting} onClick={() => exportAllAppPunches(false)}>
          <Download />
          CSV بصمات التطبيق
        </Button>
        <Button variant="outline" onClick={() => exportAllPunches(true)}>
          <Download />
          تصدير جميع البصمات (التطبيق + الجهاز) Excel
        </Button>
        <Button variant="ghost" onClick={() => exportAllPunches(false)}>
          <Download />
          CSV الكل
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {(s.cfg.branches as string[]).map((b) => {
          const g = cur(b);
          const set = g.lat != null && g.lng != null;
          return (
            <section
              key={b}
              className={cn("card-soft space-y-3", g.app_punch && "ring-2 ring-olive")}
            >
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-bold text-primary">
                  <MapPin className="size-5" />
                  {b}
                </h2>
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={g.app_punch}
                    onChange={(e) => save(b, { app_punch: e.target.checked })}
                  />
                  {g.app_punch ? <Tag c="t-g">مفعّلة</Tag> : <Tag>متوقفة</Tag>}
                </label>
              </div>
              {set ? (
                <a
                  className="block text-xs text-primary underline"
                  dir="ltr"
                  target="_blank"
                  rel="noreferrer"
                  href={`https://maps.google.com/?q=${g.lat},${g.lng}`}
                >
                  {g.lat?.toFixed(5)}, {g.lng?.toFixed(5)} · فتح في الخريطة
                </a>
              ) : (
                <p className="text-xs text-st-orange">الموقع غير محدد</p>
              )}
              <div className="flex gap-2">
                <Inp
                  aria-label={`رابط موقع ${b}`}
                  placeholder="الصق رابط خرائط قوقل"
                  value={links[b] || ""}
                  onChange={(e) => setLinks({ ...links, [b]: e.target.value })}
                />
                <Button size="sm" variant="outline" onClick={() => fromLink(b)}>
                  حفظ
                </Button>
              </div>
              <Button size="sm" variant="outline" className="w-full" onClick={() => here(b)}>
                <Crosshair />
                أنا في الفرع الحين: استخدم موقعي
              </Button>
              <label className="flex items-center gap-2 text-sm">
                المسافة المسموحة
                <Inp
                  aria-label="المسافة بالمتر"
                  type="number"
                  min={20}
                  max={2000}
                  className="w-24"
                  defaultValue={g.radius_m}
                  key={b + g.radius_m}
                  onBlur={(e) => {
                    const v = Math.max(20, Math.min(2000, +e.target.value || 100));
                    if (v !== g.radius_m) save(b, { radius_m: v });
                  }}
                />
                متر
              </label>
              <div className="rounded-xl bg-muted/60 p-3 text-sm">
                <div className="mb-2 font-semibold text-primary">فترة البصمة</div>
                <label className="mb-2 flex items-center gap-2">
                  تفتح قبل بداية الدوام بـ
                  <Inp
                    aria-label="دقائق قبل الدوام"
                    type="number"
                    min={0}
                    max={180}
                    className="w-20"
                    defaultValue={g.window_before}
                    key={b + "wb" + g.window_before}
                    onBlur={(e) => {
                      const v = Math.max(0, Math.min(180, Math.round(+e.target.value || 0)));
                      if (v !== g.window_before) save(b, { window_before: v });
                    }}
                  />
                  دقيقة
                </label>
                <label className="flex items-center gap-2">
                  وتقفل بعد نهاية الدوام بـ
                  <Inp
                    aria-label="دقائق بعد الدوام"
                    type="number"
                    min={0}
                    max={300}
                    className="w-20"
                    defaultValue={g.window_after}
                    key={b + "wa" + g.window_after}
                    onBlur={(e) => {
                      const v = Math.max(0, Math.min(300, Math.round(+e.target.value || 0)));
                      if (v !== g.window_after) save(b, { window_after: v });
                    }}
                  />
                  دقيقة
                </label>
                <p className="mt-2 text-xs text-muted-foreground">
                  خارج هالفترة التطبيق يرفض البصمة. الموظف اللي نسي يبصم تعدّل له أنت من الحضور.
                </p>
              </div>
            </section>
          );
        })}
      </div>

      <TodayBoard />

      <MissingPunchAlert />

      <NoGpsExceptions />

      <section className="card-soft mt-6">
        <h2 className="mb-3 flex items-center gap-2 font-bold text-primary">
          <Smartphone className="size-5" />
          الجوالات المربوطة ({keys.length})
        </h2>
        {!keys.length ? (
          <p className="text-sm text-muted-foreground">ما ربط أحد جواله بعد.</p>
        ) : (
          <ul className="divide-y divide-black/5 text-sm">
            {keys.map((k) => (
              <li key={k.emp_id} className="flex items-center gap-3 py-2">
                <span className="font-medium">{nameOf(k.emp_id)}</span>
                <span className="truncate text-xs text-muted-foreground" dir="ltr">
                  {k.device.match(/iPhone|Android[^;)]*|Mobile/)?.[0] || "جوال"} ·{" "}
                  {k.created_at.slice(0, 10)}
                </span>
                <Button size="sm" variant="ghost" className="ms-auto" onClick={() => resetPhone(k)}>
                  <Trash2 />
                  إلغاء الربط
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card-soft mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-bold text-primary">
            <Fingerprint className="size-5" />
            سجل بصمات التطبيق ({filteredLog.length} / {log.length})
          </h2>
          {filteredLog.length > 0 && (
            <Exports
              name={`ove-app-punches-${fDate || new Date().toISOString().slice(0, 10)}`}
              rows={[
                ["الموظف", "الفرع", "النوع", "الجوال", "الوقت", "المسافة (م)", "الحالة"],
                ...filteredLog.map((p) => [
                  nameOf(p.emp_id),
                  empOf(p.emp_id)?.branch || "—",
                  (p.kind && KIND[p.kind]) || p.kind || "—",
                  p.device || "—",
                  p.local_ts || p.at || "—",
                  p.distance == null ? "—" : Math.round(p.distance),
                  p.cancelled
                    ? "ملغاة"
                    : p.ok
                      ? p.reason === "MANUAL"
                        ? "يدوية"
                        : "مقبولة"
                      : REASON[p.reason] || p.reason || "مرفوضة",
                ]),
              ]}
            />
          )}
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <select
            aria-label="فرع السجل"
            value={fBranch}
            onChange={(e) => setFBranch(e.target.value)}
            className="h-9 rounded-xl border border-input bg-card px-3 text-sm"
          >
            <option value="">كل الفروع</option>
            {(s.cfg.branches || []).map((b: string) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
          <select
            aria-label="موظف السجل"
            value={fEmp}
            onChange={(e) => setFEmp(e.target.value)}
            className="h-9 max-w-48 rounded-xl border border-input bg-card px-3 text-sm"
          >
            <option value="">كل الموظفين</option>
            {s.emps.filter((e: any) => e.status !== "inactive" && !isTestEmployee(e.name)).map((e: any) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
          <select
            aria-label="حالة البصمة"
            value={fStatus}
            onChange={(e) => setFStatus(e.target.value)}
            className="h-9 rounded-xl border border-input bg-card px-3 text-sm"
          >
            <option value="">كل الحالات</option>
            <option value="ok">مقبولة فقط</option>
            <option value="rejected">مرفوضة فقط</option>
            <option value="cancelled">ملغاة فقط</option>
          </select>
          <Inp
            aria-label="تاريخ البصمة"
            type="date"
            value={fDate}
            onChange={(e) => setFDate(e.target.value)}
            className="w-auto"
          />
          {(fBranch || fEmp || fStatus || fDate) && (
            <Button size="sm" variant="ghost" onClick={() => { setFBranch(""); setFEmp(""); setFStatus(""); setFDate(""); }}>
              مسح الفلاتر
            </Button>
          )}
        </div>
        {!filteredLog.length ? (
          <p className="text-sm text-muted-foreground">لا توجد بصمات مطابقة للفلاتر الحالية.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted-foreground">
                <th className="py-2 text-start">الموظف</th>
                <th>النوع</th>
                <th>الجوال</th>
                <th>الوقت</th>
                <th>المسافة</th>
                <th>الحالة</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filteredLog.map((p) => (
                <tr
                  key={p.id}
                  className={cn("border-t border-black/5", p.cancelled && "opacity-50")}
                >
                  <td className="py-2 font-medium">{nameOf(p.emp_id)}</td>
                  <td className="text-center">
                    {p.kind ? (
                      <Tag c={p.kind === "in" ? "t-g" : p.kind === "out" ? "t-m" : "t-y"}>
                        {KIND[p.kind] || p.kind}
                      </Tag>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="text-center text-xs text-muted-foreground" dir="ltr">
                    {p.device || "—"}
                  </td>
                  <td className="text-center" dir="ltr">
                    {p.local_ts.replace("T", " ")}
                  </td>
                  <td className="text-center">
                    {p.distance != null ? `${Math.round(p.distance)} م` : "—"}
                    {p.accuracy ? (
                      <span className="text-xs text-muted-foreground">
                        {" "}
                        ±{Math.round(p.accuracy)}
                      </span>
                    ) : null}
                  </td>
                  <td className="text-center">
                    {p.cancelled ? (
                      <Tag>ملغاة</Tag>
                    ) : p.ok ? (
                      <Tag c="t-g">مقبولة</Tag>
                    ) : (
                      <Tag c="t-r">مرفوضة: {REASON[p.reason] || p.reason}</Tag>
                    )}
                  </td>
                  <td className="text-end">
                    {p.ok && !p.cancelled ? (
                      <Button size="sm" variant="ghost" onClick={() => cancel(p)}>
                        <Undo2 />
                        إلغاء
                      </Button>
                    ) : null}
                  </td>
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

/* ---------- Daily board: who punched from the app, who is late, who did not ---------- */
const riyadhDay = (off = 0) =>
  new Date(Date.now() + off * 864e5).toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" });
const riyadhMin = () => {
  const [h, m] = new Date()
    .toLocaleTimeString("en-GB", {
      timeZone: "Asia/Riyadh",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
    .split(":")
    .map(Number);
  return (h || 0) * 60 + (m || 0);
};
const hmMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
type BoardStatus = "absent" | "late" | "noout" | "ok" | "wait" | "none";
const STATUS: Record<BoardStatus, { label: string; c: string; rank: number }> = {
  absent: { label: "لم يبصم من التطبيق", c: "t-r", rank: 0 },
  late: { label: "متأخر", c: "t-o", rank: 1 },
  noout: { label: "بدون خروج", c: "t-y", rank: 2 },
  ok: { label: "في الوقت", c: "t-g", rank: 3 },
  wait: { label: "لم يحن دوامه", c: "", rank: 4 },
  none: { label: "لا دوام", c: "", rank: 5 },
};

function TodayBoard() {
  const s = useStore();
  const [date, setDate] = useState(riyadhDay());
  const [branch, setBranch] = useState("");
  const [filter, setFilter] = useState<"all" | BoardStatus>("all");
  const [punches, setPunches] = useState<AppPunch[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setPunches(null);
    const next = new Date(new Date(date + "T00:00:00Z").getTime() + 864e5)
      .toISOString()
      .slice(0, 10);
    T("app_punches")
      .select("id,emp_id,at,local_ts,distance,accuracy,ok,reason,cancelled,kind,device")
      .gte("local_ts", date + "T00:00")
      .lt("local_ts", next + "T00:00")
      .order("local_ts")
      .then(({ data, error }: { data: AppPunch[] | null; error: unknown }) => {
        if (error) setFailed(true);
        setPunches(data || []);
      });
  }, [date]);

  const today = riyadhDay();
  const nowM = riyadhMin();
  const rows = useMemo(() => {
    if (!punches) return [];
    const byEmp = new Map<string, AppPunch[]>();
    for (const p of punches) byEmp.set(p.emp_id, [...(byEmp.get(p.emp_id) || []), p]);
    const out: {
      id: string;
      name: string;
      branch: string;
      st: BoardStatus;
      shift: string;
      inT: string;
      outT: string;
      late: number;
      rejected: string[];
    }[] = [];
    for (const e of s.emps as any[]) {
      if (e.status === "inactive" || isTestEmployee(e.name)) continue;
      const c: any = cellOf(e, date);
      const mine = byEmp.get(e.id) || [];
      const acc = mine
        .filter((p) => p.ok && !p.cancelled)
        .sort((a, b) => a.local_ts.localeCompare(b.local_ts));
      const rejected = mine
        .filter((p) => !p.ok && !p.cancelled)
        .map((p) => REASON[p.reason] || p.reason || "مرفوضة");
      const inP = acc.find((p) => (p.kind || "in") === "in");
      const outP = [...acc].reverse().find((p) => p.kind === "out");
      const base = {
        id: e.id,
        name: e.name,
        branch: e.branch || "—",
        inT: inP ? inP.local_ts.slice(11, 16) : "",
        outT: outP ? outP.local_ts.slice(11, 16) : "",
        rejected,
      };
      if (!c || c.t !== "shift") {
        if (!acc.length) continue; // no shift and no punch: not on the board
        out.push({
          ...base,
          st: "none",
          shift: c?.t === "off" ? "راحة" : c?.t === "leave" ? "إجازة" : "بدون جدول",
          late: 0,
        });
        continue;
      }
      const shift = `${t12(c.in)} ← ${t12(c.out)}`;
      const si = hmMin(c.in);
      const endMin = hmMin(c.out) <= si ? hmMin(c.out) + 1440 : hmMin(c.out);
      const ended = date < today || (date === today && nowM > endMin);
      let st: BoardStatus;
      let late = 0;
      if (!inP) {
        st = date > today || (date === today && nowM < si) ? "wait" : "absent";
      } else {
        late = hmMin(inP.local_ts.slice(11, 16)) - si;
        st = late > graceOf(e) ? "late" : "ok";
        if (st === "ok" && ended && !outP) st = "noout";
      }
      out.push({ ...base, st, shift, late: Math.max(0, late) });
    }
    return out.sort(
      (a, b) => STATUS[a.st].rank - STATUS[b.st].rank || a.name.localeCompare(b.name, "ar"),
    );
  }, [punches, s.emps, date, today, nowM]);

  const branches = Array.from(new Set(rows.map((r) => r.branch))).sort();
  const scoped = rows.filter((r) => !branch || r.branch === branch);
  const count = (k: BoardStatus) => scoped.filter((r) => r.st === k).length;
  const shown = scoped.filter((r) => filter === "all" || r.st === filter);
  const chip = (k: "all" | BoardStatus, label: string, n: number) => (
    <button
      key={k}
      type="button"
      onClick={() => setFilter(k)}
      className={cn(
        "rounded-full border px-3 py-1 text-sm font-medium",
        filter === k
          ? "border-primary bg-primary text-primary-foreground"
          : "border-black/10 bg-white",
      )}
    >
      {label} <span className="opacity-70">({n})</span>
    </button>
  );

  return (
    <section className="card-soft mt-6">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="flex items-center gap-2 font-bold text-primary">
          <Fingerprint className="size-5" />
          بصمات اليوم من التطبيق
        </h2>
        <Inp
          aria-label="اليوم"
          type="date"
          className="w-auto"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
        />
        {date !== today ? (
          <Button size="sm" variant="ghost" onClick={() => setDate(today)}>
            اليوم
          </Button>
        ) : null}
        <select
          aria-label="الفرع"
          className="h-9 rounded-md border border-black/10 bg-white px-2 text-sm"
          value={branch}
          onChange={(e) => setBranch(e.target.value)}
        >
          <option value="">كل الفروع</option>
          {branches.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      {failed ? <p className="text-sm text-st-red">تعذّر تحميل البصمات. حدّث الصفحة.</p> : null}
      {!punches ? (
        <p className="text-sm text-muted-foreground">جاري التحميل…</p>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap gap-2">
            {chip("all", "الكل", scoped.length)}
            {chip("absent", "لم يبصم", count("absent"))}
            {chip("late", "متأخر", count("late"))}
            {chip("noout", "بدون خروج", count("noout"))}
            {chip("ok", "في الوقت", count("ok"))}
            {chip("wait", "لم يحن دوامه", count("wait"))}
            {chip("none", "لا دوام", count("none"))}
          </div>
          {!shown.length ? (
            <p className="text-sm text-muted-foreground">لا يوجد موظفون في هذا الفلتر.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>الموظف</th>
                    <th>الفرع</th>
                    <th>الدوام</th>
                    <th>الدخول</th>
                    <th>الخروج</th>
                    <th>الحالة</th>
                    <th>ملاحظة</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id}>
                      <td className="font-medium">{r.name}</td>
                      <td>{r.branch}</td>
                      <td className="whitespace-nowrap" dir="ltr">
                        {r.shift}
                      </td>
                      <td dir="ltr" className="text-center">
                        {r.inT || "—"}
                      </td>
                      <td dir="ltr" className="text-center">
                        {r.outT || "—"}
                      </td>
                      <td>
                        <Tag c={STATUS[r.st].c}>
                          {r.st === "late" ? `متأخر ${r.late} د` : STATUS[r.st].label}
                        </Tag>
                      </td>
                      <td className="text-xs text-muted-foreground">
                        {r.rejected.length ? `محاولات مرفوضة: ${r.rejected.join("، ")}` : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            يُحسب التأخر بعد السماح المحدد للفرع أو الموظف. «لم يبصم من التطبيق» يعني ما بصم من
            جواله؛ قد يكون بصم بجهاز البصمة، وتتحقق من سجل الحضور.
          </p>
        </>
      )}
    </section>
  );
}

const tm = (ts: string) => ts.slice(11, 16);
const toMin = (ts: string) =>
  Date.UTC(
    +ts.slice(0, 4),
    +ts.slice(5, 7) - 1,
    +ts.slice(8, 10),
    +ts.slice(11, 13),
    +ts.slice(14, 16),
  ) / 60000;

/** Trial check: the app's punches next to the old device's for the same day (last 14 days), with the gap in minutes. */
function AppVsDevice() {
  const s = useStore();
  const [rows, setRows] = useState<{ emp_id: string; d: string; local_ts: string }[] | null>(null);
  useEffect(() => {
    const from = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
    (supabase.from as any)("app_punches")
      .select("emp_id,d,local_ts,reason")
      .eq("ok", true)
      .eq("cancelled", false)
      .gte("d", from)
      .order("local_ts", { ascending: false })
      .then(
        ({
          data,
        }: {
          data: { emp_id: string; d: string; local_ts: string; reason: string }[] | null;
        }) => setRows((data || []).filter((r) => r.reason !== "MANUAL")),
      );
  }, []);
  if (!rows?.length) return null;
  const byDay = new Map<string, string[]>();
  for (const r of rows)
    byDay.set(`${r.emp_id}|${r.d}`, [...(byDay.get(`${r.emp_id}|${r.d}`) || []), r.local_ts]);
  const nameOf = (id: string) => (s.emps as any[]).find((e) => e.id === id)?.name || id;
  const lines = [...byDay.entries()].map(([k, app]) => {
    const all: string[] = (s.att as any)[k]?.p || [];
    const appSet = new Set(app);
    const dev = all.filter((x) => !appSet.has(x)).sort();
    const gaps = dev.length
      ? app.map((a) => Math.min(...dev.map((d) => Math.abs(toMin(a) - toMin(d)))))
      : [];
    return {
      k,
      emp: k.split("|")[0]!,
      d: k.split("|")[1]!,
      app: [...app].sort(),
      dev,
      worst: gaps.length ? Math.max(...gaps) : null,
    };
  });
  const compared = lines.filter((l) => l.worst !== null);
  const ok = compared.filter((l) => l.worst! <= 5).length;
  return (
    <section className="card-soft mt-6">
      <h2 className="mb-1 font-bold text-primary">مقارنة التطبيق مع جهاز البصمة</h2>
      <p className="mb-3 text-xs text-muted-foreground">
        خلال فترة التجربة: لكل يوم بصم فيه الموظف من التطبيق، بصمات الجهاز لنفس اليوم (بعد استيراد
        ملفه) وأكبر فرق بالدقائق.
        {compared.length
          ? ` متطابق (فرق 5 دقائق أو أقل) في ${ok} من ${compared.length} يوم.`
          : " ما فيه أيام فيها بيانات من الجهاز بعد."}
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
                <td dir="ltr" className="whitespace-nowrap text-start">
                  {l.app.map(tm).join(" · ")}
                </td>
                <td dir="ltr" className="whitespace-nowrap text-start">
                  {l.dev.length ? l.dev.map(tm).join(" · ") : "—"}
                </td>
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

/** Early warning: active branch employees with no punch (and not on rest/leave) for 3+ consecutive recent days. */
function MissingPunchAlert() {
  const s = useStore();
  const list = useMemo(() => {
    const today = new Date();
    const recent: string[] = [];
    for (let i = 1; i <= 7; i++) {
      const dt = new Date(today.getTime() - i * 864e5);
      recent.push(dt.toISOString().slice(0, 10));
    }
    const leaves = (s.leaves || []) as any[];
    const alerts: { id: string; name: string; branch: string; streak: number; lastDate: string }[] = [];
    for (const e of (s.emps || []) as any[]) {
      if (e.status === "inactive" || !e.branch || isTestEmployee(e.name)) continue;
      let streak = 0;
      let lastDate = "";
      for (const d of recent) {
        if (e.startDate && d < e.startDate) break;
        const onLeave = leaves.some((l) => l.emp === e.id && l.from <= d && d <= l.to);
        const cell = cellOf(e, d);
        const isOff = cell?.t === "off" || (!cell && e.restDay !== "" && new Date(d + "T12:00:00").getDay() === +e.restDay);
        const hasPunch = ((s.att as any)?.[`${e.id}|${d}`]?.p || []).length > 0;
        if (hasPunch) {
          lastDate = d;
          break;
        }
        if (onLeave || isOff) continue;
        streak++;
      }
      if (streak >= 3) alerts.push({ id: e.id, name: e.name, branch: e.branch, streak, lastDate });
    }
    return alerts.sort((a, b) => b.streak - a.streak);
  }, [s.emps, s.att, s.leaves, s.roster]);

  if (!list.length) return null;
  return (
    <section className="card-soft mt-6 border-s-4 border-st-orange bg-st-orange/5">
      <h2 className="mb-1 flex items-center gap-2 font-bold text-primary">
        <AlertTriangle className="size-5 text-st-orange" />
        تنبيه: موظفون بدون بصمة منذ 3 أيام أو أكثر ({list.length})
      </h2>
      <p className="mb-3 text-xs text-muted-foreground">
        مراجعة مبكرة لاكتشاف عدم ربط الجوال أو نسيان استيراد ملف جهاز البصمة قبل نهاية الشهر.
      </p>
      <div className="flex flex-wrap gap-2">
        {list.map((a) => (
          <Tag key={a.id} c="t-o">
            {a.name} · {a.branch} ({a.streak} أيام{a.lastDate ? ` · آخر بصمة ${a.lastDate.slice(5)}` : " · بلا بصمة"})
          </Tag>
        ))}
      </div>
    </section>
  );
}

/** Per-employee exception toggle allowing app punch without GPS/location enforcement (employees.extra.anyPlace). */
function NoGpsExceptions() {
  const s = useStore();
  const [saving, setSaving] = useState("");
  const [localMap, setLocalMap] = useState<Record<string, boolean>>({});
  const emps = useMemo(
    () =>
      ((s.emps || []) as any[])
        .filter((e) => e.status !== "inactive" && e.branch && !isTestEmployee(e.name))
        .sort((a, b) => (a.branch || "").localeCompare(b.branch || "") || (a.name || "").localeCompare(b.name || "")),
    [s.emps],
  );

  async function toggle(e: any, enabled: boolean) {
    setSaving(e.id);
    setLocalMap((m) => ({ ...m, [e.id]: enabled }));
    try {
      const { data: row, error: errRead } = await (supabase.from("employees") as any)
        .select("extra")
        .eq("id", e.id)
        .maybeSingle();
      if (errRead) throw errRead;
      const nextExtra = { ...(row?.extra || {}), anyPlace: enabled ? "1" : "" };
      if (!enabled) delete nextExtra.anyPlace;
      const { error } = await (supabase.from("employees") as any)
        .update({ extra: nextExtra })
        .eq("id", e.id);
      if (error) throw error;
      toast.success(enabled ? `تم تفعيل البصمة بدون موقع لـ ${e.name}` : `تم إعادة اشتراط الموقع لـ ${e.name}`);
    } catch {
      setLocalMap((m) => ({ ...m, [e.id]: !enabled }));
      toast.error("تعذّر تحديث الاستثناء");
    } finally {
      setSaving("");
    }
  }

  return (
    <section className="card-soft mt-6">
      <h2 className="mb-1 flex items-center gap-2 font-bold text-primary">
        <MapPin className="size-5" />
        استثناء الموقع (البصمة بدون GPS)
      </h2>
      <p className="mb-3 text-xs text-muted-foreground">
        فعّل هذا الخيار للموظفين الذين تواجه أجهزتهم مشكلة في الموقع ليسمح لهم النظام بالبصمة دون اشتراط التحقق الجغرافي (`anyPlace`).
      </p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {emps.map((e) => {
          const val = localMap[e.id] !== undefined ? localMap[e.id] : Boolean(e.extra?.anyPlace || e.anyPlace);
          return (
            <label
              key={e.id}
              className={cn(
                "flex cursor-pointer items-center justify-between rounded-xl border border-black/5 px-3 py-2 text-sm",
                val && "border-olive bg-olive/5",
              )}
            >
              <div>
                <div className="font-medium">{e.name}</div>
                <div className="text-xs text-muted-foreground">{e.branch}</div>
              </div>
              <span className="flex items-center gap-2">
                {val ? <Tag c="t-g">مستثنى</Tag> : null}
                <input
                  type="checkbox"
                  checked={val}
                  disabled={saving === e.id}
                  onChange={(ev) => toggle(e, ev.target.checked)}
                />
              </span>
            </label>
          );
        })}
      </div>
    </section>
  );
}

