import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Send,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import { downloadSchedulePdf, enBranch, enDay, enLabel, enName, isTestEmployee, scheduleHtml } from "@/lib/schedule-pdf";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import {
  TODAY,
  DAYS,
  addD,
  dd,
  wkStart,
  weekDays,
  cellOf,
  lblTxt,
  branchOn,
  schedEmps,
  weekConflicts,
  snapWeek,
  lastPub,
  pubDiff,
  copyWeek,
  genRotation,
  coverOf,
} from "@/lib/engine";
import { change, guardDates } from "@/lib/hr";
import { PageTitle, Bar, Inp, Sel, Modal, Grid, F, Tag } from "../ui";
import { SwapRequests } from "./swap-requests";
import { AvailabilityPanel } from "./voice-requests";
import { Table, Exports, Submit } from "./shared";

/** Morning when most of the employee's shifts in the period start 04:00–12:00 (same rule as the coverage table). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function shiftKind(e: any, days: string[]): "am" | "pm" | undefined {
  const starts = days
    .map((d) => cellOf(e, d))
    .filter((c): c is NonNullable<typeof c> => !!(c && c.t === "shift" && c.in))
    .map((c) => {
      const [h = 0, m = 0] = String(c.in).split(":").map(Number);
      return h * 60 + m;
    });
  if (!starts.length) return undefined;
  const am = starts.filter((m) => m >= 240 && m < 720).length;
  return am * 2 >= starts.length ? "am" : "pm";
}
const ROW_BG = { am: "#FBF3DC", pm: "#DFE6D2" } as const;

/** The shifts people actually work (most common first), offered as one-tap presets. */
function usePresets() {
  const s = useStore();
  const count = new Map<string, number>();
  const add = (a?: string, b?: string) => {
    if (a && b) count.set(`${a}|${b}`, (count.get(`${a}|${b}`) || 0) + 1);
  };
  for (const e of s.emps as any[]) {
    if (e.status === "inactive") continue;
    add(e.shiftIn, e.shiftOut);
    for (const d of Object.values(e.dow || {}) as any[]) add(d?.in, d?.out);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k]) => k.split("|") as [string, string]);
}
function Presets({ onPick }: { onPick: (a: string, b: string) => void }) {
  const list = usePresets();
  if (!list.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <span className="w-full text-xs text-muted-foreground">دوامات شائعة، اضغط لتعبئة الساعات:</span>
      {list.map(([a, b]) => (
        <button key={a + b} type="button" className="rounded-full border border-black/10 bg-card px-3 py-1 text-xs font-semibold text-primary hover:bg-muted" onClick={() => onPick(a, b)}>
          {a} ← {b}
        </button>
      ))}
    </div>
  );
}

export function Schedule() {
  const s = useStore();
  const [date, setDate] = useState(TODAY);
  const [mode, setMode] = useState("week");
  const [br, setBr] = useState("");
  const [draft, setDraft] = useState<any>(null);
  const [rotation, setRotation] = useState(false);
  const [order, setOrder] = useState<string[]>([]);
  const [rbr, setRbr] = useState(s.cfg.branches[0]);
  const [from, setFrom] = useState(TODAY.slice(0, 7));
  const [to, setTo] = useState("2027-04");
  const [weekday, setWeekday] = useState("6");
  const [busy, setBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [copy, setCopy] = useState(false);
  const [range, setRange] = useState<any>(null);
  const [restSwap, setRestSwap] = useState<{ e: string; from: string; to: string; note: string } | null>(null);
  const [src, setSrc] = useState(addD(wkStart(date), -7));
  const ws = wkStart(date);
  const days: string[] =
    mode === "day"
      ? [date]
      : mode === "week"
        ? weekDays(ws)
        : Array.from(
            { length: new Date(+date.slice(0, 4), +date.slice(5, 7), 0).getDate() },
            (_, i) => date.slice(0, 7) + "-" + String(i + 1).padStart(2, "0"),
          );
  const employees = schedEmps().filter((e: any) => !br || days.some((d) => branchOn(e, d) === br));
  const conflicts = Array.from(new Set(days.map((d) => wkStart(d)))).flatMap((w) =>
    weekConflicts(w),
  );
  const pub = lastPub(ws),
    diff = pubDiff(ws);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rowBg = (e: any) => {
    const k = shiftKind(e, days);
    return k ? ROW_BG[k] : "var(--background)";
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const exported = employees.filter((e: any) => !isTestEmployee(e.name));
  const exportData = [
    ["الموظف", "التاريخ", "الحالة", "الفرع", "ملاحظات"],
    ...exported.flatMap((e: any) =>
      days.map((d) => [e.name, d, lblTxt(cellOf(e, d)), branchOn(e, d), cellOf(e, d)?.note]),
    ),
  ];
  const move = (n: number) => {
    if (mode === "month") {
      const d = dd(date);
      d.setDate(1);
      d.setMonth(d.getMonth() + n);
      setDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`);
    } else setDate(addD(date, n * (mode === "week" ? 7 : 1)));
  };
  return (
    <>
      <PageTitle>جدول الدوام</PageTitle>
      <SwapRequests />
      <AvailabilityPanel ws={ws} />
      <Bar>
        <Button
          aria-label="الفترة السابقة"
          title="السابق"
          variant="outline"
          size="icon"
          onClick={() => move(-1)}
        >
          <ArrowRight />
        </Button>
        <Inp
          aria-label="تاريخ الجدول"
          type="date"
          className="w-auto"
          value={date}
          onChange={(e) => setDate(e.target.value || TODAY)}
        />
        <Button
          aria-label="الفترة التالية"
          title="التالي"
          variant="outline"
          size="icon"
          onClick={() => move(1)}
        >
          <ArrowLeft />
        </Button>
        <div className="flex border rounded-md p-1">
          {[
            ["day", "يومي"],
            ["week", "أسبوعي"],
            ["month", "شهري"],
          ].map(([v = "", l = ""]) => (
            <Button
              key={v}
              size="sm"
              variant={mode === v ? "secondary" : "ghost"}
              onClick={() => setMode(v)}
            >
              {l}
            </Button>
          ))}
        </div>
        <Sel
          aria-label="فرع الجدول"
          className="w-auto"
          value={br}
          onChange={(e) => setBr(e.target.value)}
          options={[["", "كل الفروع"], ...s.cfg.branches]}
        />
      </Bar>
      <Bar>
        <Button className="mt-3" variant="outline" onClick={() => setCopy(true)}>
          <Copy />
          نسخ أسبوع
        </Button>
        <Button
          className="mt-3"
          variant="outline"
          onClick={() => setRange({ e: "", from: date, to: date, t: "shift", in: "", out: "", note: "", skipRest: true })}
        >
          دوام لفترة
        </Button>
        <Button
          className="mt-3"
          variant="outline"
          onClick={() => {
            setOrder(
              s.emps
                .filter(
                  (e: any) =>
                    e.branch === rbr &&
                    e.nat !== "سعودي" &&
                    e.status !== "inactive" &&
                    e.cat === "موظف فرع",
                )
                .map((e: any) => e.id)
                .slice(0, 4),
            );
            setRotation(true);
          }}
        >
          <RotateCcw />
          الراحة الدورية
        </Button>
        <Button
          className="mt-3"
          variant="outline"
          onClick={() => {
            const firstEmp = employees[0]?.id || "";
            setRestSwap({ e: firstEmp, from: date, to: addD(date, 1), note: "" });
          }}
        >
          نقل يوم راحة
        </Button>
        <Button
          className="mt-3"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await change("جدول: اعتماد ونشر", ws, () =>
              s.pubs.push({
                id: crypto.randomUUID(),
                week: ws,
                ver: (pub?.ver || 0) + 1,
                at: new Date().toISOString(),
                by: "المالك",
                snap: snapWeek(ws),
              }),
            );
            setBusy(false);
          }}
        >
          <Send />
          نشر أسبوع {ws}
        </Button>
        <div className="mt-3">
          <Bar>
            <Exports name="ove-schedule" rows={exportData} pdf={async () => {
                setPdfBusy(true);
                try {
                  const place = br ? `${enBranch(br)} Schedule` : "All Branches Schedule";
                  const period =
                    mode === "day"
                      ? `${enDay(dd(date))} ${date}`
                      : mode === "week"
                        ? `Week ${days[0]} to ${days[days.length - 1]}`
                        : `Month ${date.slice(0, 7)}`;
                  const html = scheduleHtml({
                    en: true,
                    title: place,
                    subtitle: `Work schedule · ${period}`,
                    heads: [
                      "Employee",
                      ...days.map((d) =>
                        mode === "month"
                          ? d.slice(8)
                          : `${enDay(dd(d))} ${d.slice(8)}/${d.slice(5, 7)}`,
                      ),
                    ],

                    rows: exported
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      .map((e: any) => ({ e, shift: shiftKind(e, days) }))
                      .sort((a: any, b: any) =>
                        a.shift === b.shift ? 0 : a.shift === "am" ? -1 : b.shift === "am" ? 1 : 0,
                      )
                      .map(({ e, shift }: any) => ({
                        shift,
                        name: enName(e),
                        cells: days.map((d) => {
                          const c = cellOf(e, d);
                          return {
                            text: enLabel(c),
                            kind: !c
                              ? "none"
                              : c.t === "off"
                                ? "off"
                                : c.t === "leave"
                                  ? "leave"
                                  : "shift",
                          };
                        }),
                      })),
                    company: "OVE Café",
                    generated: `Issued ${new Date().toISOString().slice(0, 10)}`,
                  });
                  await downloadSchedulePdf(html, `ove-${br || "all"}-${days[0]}.pdf`);
                } catch {
                  toast.error("تعذّر إنشاء ملف PDF");
                } finally {
                  setPdfBusy(false);
                }
              }} pdfLabel="PDF" pdfBusy={pdfBusy} />
          </Bar>
        </div>
        {pub && (
          <Tag c={diff ? "t-o" : "t-g"}>
            نسخة {pub.ver}
            {diff ? ` · تغيّر ${diff} موظف` : " · مطابق للنشر"}
          </Tag>
        )}
      </Bar>
      <div className="mt-5">
        <Table
          cards={false}
          heads={["الموظف", ...days.map((d) => `${DAYS[dd(d).getDay()]} ${d.slice(5)}`)]}
          empty={!employees.length}
        >
          {employees.map((e: any) => (
            <tr key={e.id} style={{ background: rowBg(e) }}>
              <td
                className="min-w-36 font-semibold sticky start-0 z-10"
                style={{ background: rowBg(e) }}
              >
                {e.name}
                <div className="text-xs text-muted-foreground font-normal">{e.branch}</div>
              </td>
              {days.map((d) => {
                const c = cellOf(e, d);
                return (
                  <td key={d} className="min-w-36">
                    <Button
                      variant={c?.t === "off" ? "secondary" : "ghost"}
                      className="h-auto min-h-12 w-full flex-col gap-0.5"
                      onClick={() =>
                        setDraft({
                          e: e.id,
                          d,
                          ...(c || { t: "shift", in: "", out: "", br: "", note: "" }),
                        })
                      }
                    >
                      {lblTxt(c)}
                      {c?.br && <span className="text-xs text-sage">{c.br}</span>}
                      {c?.note && (
                        <span className="text-xs text-muted-foreground whitespace-normal max-w-32">
                          {c.note}
                        </span>
                      )}
                    </Button>
                  </td>
                );
              })}
            </tr>
          ))}
        </Table>
      </div>
      {br && (
        <div className="mt-4">
          <h2 className="font-semibold text-primary mb-2">تغطية {br}</h2>
          <Table heads={["اليوم", "صباحي", "مسائي"]}>
            {days.map((d) => {
              const c = coverOf(br, d);
              return (
                <tr key={d}>
                  <td>{d}</td>
                  <td>{c.am}</td>
                  <td>{c.pm}</td>
                </tr>
              );
            })}
          </Table>
        </div>
      )}
      <section className="mt-6 border-t pt-4">
        <h2 className="font-semibold text-primary mb-2">تعارضات الجدول · {conflicts.length}</h2>
        {conflicts.length ? (
          <ul className="text-sm text-st-orange space-y-2">
            {conflicts.map((c: string, i: number) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        ) : (
          <Tag c="t-g">لا توجد تعارضات</Tag>
        )}
      </section>
      <Modal title="دوام لفترة (أيام متتالية)" open={!!range} onClose={() => setRange(null)}>
        {range && (
          <form
            className="space-y-4"
            onSubmit={async (ev) => {
              ev.preventDefault();
              if (!range.e) return void toast.error("اختر الموظف");
              if (range.to < range.from) return void toast.error("نهاية الفترة قبل بدايتها");
              if (range.t === "shift" && (!range.in || !range.out)) return void toast.error("أدخل بداية ونهاية الدوام");
              const emp: any = s.emps.find((e: any) => e.id === range.e);
              const days: string[] = [];
              for (let d = range.from; d <= range.to && days.length < 62; d = addD(d, 1)) days.push(d);
              const use = days.filter((d) => !(range.skipRest && range.t === "shift" && emp?.restDay !== "" && String(dd(d).getDay()) === String(emp?.restDay)));
              if (!guardDates(use)) return;
              setBusy(true);
              const ok = await change("تعديل جدول لفترة", `${emp?.name} · ${range.from} — ${range.to} (${use.length} يوم)`, () => {
                for (const d of use) {
                  s.roster[range.e + "|" + d] = {
                    t: range.t,
                    in: range.t === "shift" ? range.in : "",
                    out: range.t === "shift" ? range.out : "",
                    br: emp?.branch || "",
                    note: range.note,
                  };
                }
              });
              setBusy(false);
              if (ok) {
                toast.success(`تم تعديل ${use.length} يوم`);
                setRange(null);
              }
            }}
          >
            <Grid>
              <F label="الموظف" wide>
                <Sel
                  value={range.e}
                  onChange={(e) => setRange({ ...range, e: e.target.value })}
                  options={[["", "اختر…"], ...s.emps.filter((e: any) => e.status !== "inactive").map((e: any) => [e.id, e.name] as [string, string])]}
                />
              </F>
              <F label="من يوم"><Inp type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></F>
              <F label="إلى يوم"><Inp type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></F>
              <F label="النوع">
                <Sel value={range.t} onChange={(e) => setRange({ ...range, t: e.target.value })} options={[["shift", "دوام"], ["off", "راحة"], ["leave", "إجازة"]]} />
              </F>
              {range.t === "shift" ? (
                <>
                  <F label="بداية الدوام"><Inp type="time" value={range.in} onChange={(e) => setRange({ ...range, in: e.target.value })} /></F>
                  <F label="نهاية الدوام"><Inp type="time" value={range.out} onChange={(e) => setRange({ ...range, out: e.target.value })} /></F>
                  <div className="sm:col-span-2"><Presets onPick={(a, b) => setRange({ ...range, in: a, out: b })} /></div>
                </>
              ) : null}
              <F label="ملاحظة (اختياري)" wide><Inp value={range.note} onChange={(e) => setRange({ ...range, note: e.target.value })} /></F>
            </Grid>
            {range.t === "shift" ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={range.skipRest} onChange={(e) => setRange({ ...range, skipRest: e.target.checked })} />
                تخطَّ يوم الراحة الأسبوعية للموظف
              </label>
            ) : null}
            <Submit busy={busy} />
          </form>
        )}
      </Modal>
      <Modal title="تعديل يوم الدوام" open={!!draft} onClose={() => setDraft(null)}>
        {draft && (
          <form
            className="space-y-4"
            onSubmit={async (ev) => {
              ev.preventDefault();
              if (!guardDates([draft.d])) return;
              setBusy(true);
              const ok = await change(
                "تعديل جدول",
                `${s.emps.find((e: any) => e.id === draft.e)?.name} · ${draft.d}`,
                () => {
                  s.roster[draft.e + "|" + draft.d] = {
                    t: draft.t,
                    in: draft.t === "shift" ? draft.in : "",
                    out: draft.t === "shift" ? draft.out : "",
                    br: draft.br,
                    note: draft.note,
                  };
                },
              );
              setBusy(false);
              if (ok) setDraft(null);
            }}
          >
            <p>
              {s.emps.find((e: any) => e.id === draft.e)?.name} · {draft.d}
            </p>
            <F label="الحالة">
              <Sel
                value={draft.t}
                onChange={(e) => setDraft({ ...draft, t: e.target.value })}
                options={[
                  ["shift", "دوام"],
                  ["off", "راحة"],
                  ["leave", "إجازة"],
                ]}
              />
            </F>
            {draft.t === "shift" && (
              <Grid>
                {[
                  ["in", "دخول"],
                  ["out", "خروج"],
                ].map(([k = "", l = ""]) => (
                  <F key={k} label={l}>
                    <Inp
                      required
                      type="time"
                      value={draft[k]}
                      onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                    />
                  </F>
                ))}
                <div className="sm:col-span-2"><Presets onPick={(a, b) => setDraft({ ...draft, in: a, out: b })} /></div>
              </Grid>
            )}
            <F label="الفرع البديل">
              <Sel
                value={draft.br}
                onChange={(e) => setDraft({ ...draft, br: e.target.value })}
                options={[["", "الفرع الأساسي"], ...s.cfg.branches]}
              />
            </F>
            <F label="ملاحظات">
              <Inp
                value={draft.note}
                onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              />
            </F>
            <Bar>
              <Submit busy={busy} />
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={async () => {
                  if (!guardDates([draft.d])) return;
                  await change("إعادة الجدول الأساسي", draft.d, () => {
                    delete s.roster[draft.e + "|" + draft.d];
                  });
                  setDraft(null);
                }}
              >
                إعادة الأساسي
              </Button>
            </Bar>
          </form>
        )}
      </Modal>
      <Modal title="نسخ الأسبوع" open={copy} onClose={() => setCopy(false)}>
        <F label="من أسبوع">
          <Inp type="date" value={src} onChange={(e) => setSrc(e.target.value)} />
        </F>
        <p className="text-sm">إلى الأسبوع {ws}</p>
        <Button
          disabled={busy}
          onClick={async () => {
            if (!guardDates(weekDays(ws))) return;
            setBusy(true);
            await change("نسخ جدول", wkStart(src) + " → " + ws, () => copyWeek(wkStart(src), ws));
            setBusy(false);
            setCopy(false);
          }}
        >
          نسخ
        </Button>
      </Modal>
      <Modal title="مولّد الراحة الدورية" open={rotation} onClose={() => setRotation(false)}>
        <div className="space-y-4">
          <F label="الفرع">
            <Sel
              value={rbr}
              onChange={(ev) => {
                setRbr(ev.target.value);
                setOrder(
                  s.emps
                    .filter(
                      (e: any) =>
                        e.branch === ev.target.value &&
                        e.nat !== "سعودي" &&
                        e.status !== "inactive" &&
                        e.cat === "موظف فرع",
                    )
                    .map((e: any) => e.id)
                    .slice(0, 4),
                );
              }}
              options={s.cfg.branches}
            />
          </F>
          <F label="اليوم">
            <Sel
              value={weekday}
              onChange={(e) => setWeekday(e.target.value)}
              options={DAYS.map((d: string, i: number) => [String(i), d])}
            />
          </F>
          <Grid>
            <F label="من شهر">
              <Inp type="month" value={from} onChange={(e) => setFrom(e.target.value)} />
            </F>
            <F label="إلى شهر">
              <Inp type="month" min={from} value={to} onChange={(e) => setTo(e.target.value)} />
            </F>
          </Grid>
          {order.map((id, i) => (
            <Bar key={i}>
              <span className="w-8 text-sm">{i + 1}</span>
              <Sel
                className="flex-1"
                value={id}
                onChange={(e) => setOrder(order.map((x, j) => (j === i ? e.target.value : x)))}
                options={s.emps
                  .filter(
                    (e: any) => e.branch === rbr && e.nat !== "سعودي" && e.status !== "inactive",
                  )
                  .map((e: any) => [e.id, e.name])}
              />
              <Button
                title="للأعلى"
                aria-label="للأعلى"
                size="icon"
                variant="ghost"
                disabled={!i}
                onClick={() => {
                  const a = [...order];
                  const current = a[i],
                    previous = a[i - 1];
                  if (current === undefined || previous === undefined) return;
                  [a[i - 1], a[i]] = [current, previous];
                  setOrder(a);
                }}
              >
                <ArrowUp />
              </Button>
              <Button
                title="للأسفل"
                aria-label="للأسفل"
                size="icon"
                variant="ghost"
                disabled={i === order.length - 1}
                onClick={() => {
                  const a = [...order];
                  const current = a[i],
                    next = a[i + 1];
                  if (current === undefined || next === undefined) return;
                  [a[i + 1], a[i]] = [current, next];
                  setOrder(a);
                }}
              >
                <ArrowDown />
              </Button>
            </Bar>
          ))}
          <p className="text-sm text-muted-foreground">السبت الخامس: بدون راحة دورية</p>
          <Button
            disabled={
              busy || order.length !== 4 || new Set(order).size !== 4 || !from || !to || from > to
            }
            onClick={async () => {
              const ds = [];
              for (let d = from + "-01"; d <= to + "-31"; d = addD(d, 1)) ds.push(d);
              if (!guardDates(ds)) return;
              setBusy(true);
              await change("توليد راحة دورية", `${rbr} · ${from} — ${to}`, () =>
                genRotation(order, +weekday, from, to),
              );
              setBusy(false);
              setRotation(false);
            }}
          >
            توليد وحفظ
          </Button>
        </div>
      </Modal>
      <Modal
        title="نقل يوم راحة لمرة واحدة"
        open={!!restSwap}
        onClose={() => setRestSwap(null)}
      >
        {restSwap && (
          <form
            className="space-y-4"
            onSubmit={async (ev) => {
              ev.preventDefault();
              if (!restSwap.e || !restSwap.from || !restSwap.to) return;
              if (restSwap.from === restSwap.to) {
                toast.error("اختر يومين مختلفين.");
                return;
              }
              if (!guardDates([restSwap.from, restSwap.to])) return;
              const emp = s.emps.find((x: any) => x.id === restSwap.e);
              if (!emp) return;
              const note = restSwap.note.trim();
              setBusy(true);
              const ok = await change(
                "نقل يوم راحة",
                `${emp.name} · من ${restSwap.from} إلى ${restSwap.to}`,
                () => {
                  // Original rest day becomes a working shift using the employee's default shift
                  s.roster[`${emp.id}|${restSwap.from}`] = {
                    t: "shift",
                    in: emp.shiftIn || "",
                    out: emp.shiftOut || "",
                    note: note || `بدل راحة نُقلت إلى ${restSwap.to}`,
                  };
                  // New day becomes a one-time off day
                  s.roster[`${emp.id}|${restSwap.to}`] = {
                    t: "off",
                    in: "",
                    out: "",
                    note: note || `راحة منقولة من ${restSwap.from}`,
                  };
                },
              );
              setBusy(false);
              if (ok) {
                toast.success(`تم نقل راحة ${emp.name} إلى ${restSwap.to}`);
                setRestSwap(null);
              }
            }}
          >
            <p className="text-sm text-muted-foreground">
              يحوّل يوم الراحة الأصلي إلى يوم دوام، ويجعل اليوم البديل راحة لمرة واحدة دون تعديل
              الجدول الأسبوعي الثابت.
            </p>
            <Grid>
              <F label="الموظف">
                <Sel
                  value={restSwap.e}
                  onChange={(e) => setRestSwap({ ...restSwap, e: e.target.value })}
                  options={employees.map((e: any) => [e.id, e.name])}
                />
              </F>
              <F label="يوم الراحة الأصلي (يصبح دواماً)">
                <Inp
                  required
                  type="date"
                  value={restSwap.from}
                  onChange={(e) => setRestSwap({ ...restSwap, from: e.target.value })}
                />
              </F>
              <F label="اليوم البديل للراحة">
                <Inp
                  required
                  type="date"
                  value={restSwap.to}
                  onChange={(e) => setRestSwap({ ...restSwap, to: e.target.value })}
                />
              </F>
              <F label="ملاحظة (اختياري)">
                <Inp
                  placeholder="مثال: بطلب الموظف أو لتغطية فرع"
                  value={restSwap.note}
                  onChange={(e) => setRestSwap({ ...restSwap, note: e.target.value })}
                />
              </F>
            </Grid>
            <Submit busy={busy} />
          </form>
        )}
      </Modal>
    </>
  );
}
