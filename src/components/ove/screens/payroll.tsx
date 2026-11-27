/* eslint-disable @typescript-eslint/no-explicit-any -- the shared HR store is untyped (engine port) */
import { useEffect, useState } from "react";
import { BadgeCheck, Banknote, FileSpreadsheet, FileText, Pencil, RotateCcw, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/lib/store";
import { TODAY, monthRows } from "@/lib/engine";
import { change, summarize } from "@/lib/hr";
import { downloadSchedulePdf, isTestEmployee, scheduleHtml } from "@/lib/schedule-pdf";
import { PageTitle, Bar, Inp, Sel, Tag, Modal, F, Grid } from "../ui";
import { Table, Exports } from "./shared";
import { suggestPenalties } from "@/lib/penalties";
import { downloadAccountantBook, downloadBankFile, ibanOk } from "@/lib/bank";
import { PenaltiesPanel, penaltiesTable, type PenaltyRow } from "./penalties-panel";
import { PayrollNextSteps, PayrollReadiness, type ReadyItem } from "./payroll-ready";
import { usePending } from "./pending-banner";
import { overtimeMinutes, overtimePay } from "@/lib/overtime";
import { gosiShares } from "@/lib/gosi";
import { exportRows as dl } from "@/lib/hr";

type Adv = {
  emp_id: string;
  amount: number | string;
  months: number;
  status: string;
  decided_at: string | null;
};

type Run = { month: string; paid_at: string; total: number | string; count: number };
type Slip = {
  emp_id: string;
  basic: number | string;
  housing: number | string;
  transport: number | string;
  other_allow: number | string;
  gross: number | string;
  absence_days: number | string;
  absence_ded: number | string;
  advance: number | string;
  penalties: number | string;
  net: number | string;
};

const num = (v: unknown) => (Number.isFinite(+(v as number)) ? +(v as number) : 0);
const sar = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const monthIndex = (m: string) => +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1;

/** Installment of an approved advance for a payroll month: deducted from the month after approval, for `months` months. */
export function advanceInstallment(a: Adv, month: string) {
  if (a.status !== "approved" || !a.decided_at) return 0;
  const first = monthIndex(a.decided_at.slice(0, 7)) + 1;
  const m = monthIndex(month);
  if (m < first || m >= first + a.months) return 0;
  return Math.round((num(a.amount) / a.months) * 100) / 100;
}

/** Employee share of social insurance (GOSI): 9.75% of basic + housing, Saudis only, capped at a 45,000 wage.
 *  `e.gosi === false` marks someone not registered (e.g. an owner / partner). */
export const GOSI_RATE = 0.0975;
export function gosiOf(e: any) {
  if (e.nat !== "سعودي" || e.gosi === false) return 0;
  const wage = Math.min(45000, num(e.salary) + num(e.housing));
  return Math.round(wage * GOSI_RATE * 100) / 100;
}

/** Absence deduction: daily wage = monthly gross / 30 (Saudi labour practice), per unexcused absence day. */
export function payrollLine(e: any, absences: number, advance: number, penalties = 0) {
  const basic = num(e.salary),
    housing = num(e.housing),
    transport = num(e.transport),
    other = num(e.otherAllow);
  const gross = basic + housing + transport + other;
  const absenceDed = Math.round((gross / 30) * absences * 100) / 100;
  const pen = Math.round(penalties * 100) / 100;
  const gosi = gosiOf(e);
  return {
    basic,
    housing,
    transport,
    other,
    gross,
    absences,
    absenceDed,
    advance,
    penalties: pen,
    gosi,
    net: Math.round((gross - absenceDed - advance - pen - gosi) * 100) / 100,
  };
}

/** Manual per-employee, per-month overrides ("تعديل"). Only the fields the owner changed are stored, so everything
 *  else keeps following the automatic calculation. `net` and `otherDed` are optional extras. */
export type PayAdj = Partial<{
  basic: number; housing: number; transport: number; other: number; absences: number; absenceDed: number;
  advance: number; penalties: number; gosi: number; otherDed: number; net: number; note: string;
}>;
export const ADJ_FIELDS: [keyof PayAdj, string][] = [
  ["basic", "الأساسي"], ["housing", "السكن"], ["transport", "النقل"], ["other", "أخرى (بدلات / مكافآت)"],
  ["absences", "أيام الغياب"], ["absenceDed", "خصم الغياب"], ["advance", "قسط السلفة"],
  ["penalties", "الجزاءات"], ["gosi", "التأمينات"], ["otherDed", "خصم آخر"],
];
export function applyAdj(base: ReturnType<typeof payrollLine>, ov: PayAdj | undefined) {
  const o = ov || {};
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const basic = o.basic ?? base.basic, housing = o.housing ?? base.housing, transport = o.transport ?? base.transport, other = o.other ?? base.other;
  const gross = r2(basic + housing + transport + other);
  const absences = o.absences ?? base.absences;
  const absenceDed = o.absenceDed ?? (o.absences != null || o.basic != null || o.housing != null || o.transport != null || o.other != null ? r2((gross / 30) * absences) : base.absenceDed);
  const advance = o.advance ?? base.advance, penalties = o.penalties ?? base.penalties, gosi = o.gosi ?? base.gosi, otherDed = o.otherDed ?? 0;
  const net = o.net ?? r2(gross - absenceDed - advance - penalties - gosi - otherDed);
  return { basic, housing, transport, other, gross, absences, absenceDed, advance, penalties, gosi, otherDed, net, adj: Object.keys(o).length > 0, note: o.note || "" };
}

export function Payroll() {
  const s = useStore();
  const [month, setMonth] = useState(TODAY.slice(0, 7));
  const [br, setBr] = useState("");
  const [advances, setAdvances] = useState<Adv[]>([]);
  const [busy, setBusy] = useState(false);
  const [decided, setDecided] = useState<PenaltyRow[]>([]);
  const [tick, setTick] = useState(0);
  const [run, setRun] = useState<Run | null>(null);
  const [slips, setSlips] = useState<Slip[]>([]);
  const [confirm, setConfirm] = useState<"" | "pay" | "reopen">("");
  const [checked, setChecked] = useState(false);
  const [bonus, setBonus] = useState<Record<string, number>>({});
  const [ignoreAll, setIgnoreAll] = useState(false);
  const [prev, setPrev] = useState<Record<string, number>>({});
  const pend = usePending();
  const [editId, setEditId] = useState<string>("");
  const [form, setForm] = useState<Record<string, string>>({});

  useEffect(() => {
    (supabase.from as any)("advance_requests")
      .select("emp_id,amount,months,status,decided_at")
      .eq("status", "approved")
      .then(({ data }: { data: Adv[] | null }) => setAdvances(data || []));
  }, []);
  useEffect(() => {
    let alive = true;
    (supabase.from as any)("payroll_runs")
      .select("month,paid_at,total,count")
      .eq("month", month)
      .maybeSingle()
      .then(({ data, error }: { data: Run | null; error: unknown }) => alive && setRun(error ? null : data));
    (supabase.from as any)("payslips")
      .select("emp_id,basic,housing,transport,other_allow,gross,absence_days,absence_ded,advance,penalties,net,details")
      .eq("month", month)
      .then(({ data, error }: { data: Slip[] | null; error: unknown }) => alive && setSlips(error ? [] : data || []));
    return () => {
      alive = false;
    };
  }, [month, tick]);
  useEffect(() => {
    const [y, m] = month.split("-").map(Number);
    const pm = m === 1 ? `${y! - 1}-12` : `${y}-${String(m! - 1).padStart(2, "0")}`;
    (supabase.from as any)("payslips")
      .select("emp_id,net")
      .eq("month", pm)
      .then(({ data, error }: { data: { emp_id: string; net: number | string }[] | null; error: unknown }) =>
        setPrev(error ? {} : Object.fromEntries((data || []).map((r) => [r.emp_id, +r.net]))),
      );
  }, [month, tick]);
  useEffect(() => {
    (supabase.from as any)("emp_ratings")
      .select("emp_id,bonus")
      .eq("month", month)
      .then(({ data, error }: { data: { emp_id: string; bonus: number | string }[] | null; error: unknown }) =>
        setBonus(error ? {} : Object.fromEntries((data || []).filter((r) => +r.bonus > 0).map((r) => [r.emp_id, +r.bonus]))),
      );
  }, [month, tick]);
  useEffect(() => {
    penaltiesTable()
      .select("id,emp_id,d,item,status,penalty,offence,amount")
      .eq("month", month)
      .then(({ data, error }: { data: PenaltyRow[] | null; error: unknown }) =>
        setDecided(error ? [] : data || []),
      );
  }, [month, tick]);

  const allEmps = s.emps.filter((e: any) => e.status !== "inactive" && !isTestEmployee(e.name));
  const emps = allEmps.filter((e: any) => !br || e.branch === br);
  const rowsM = monthRows(month).filter(
    (r: any) => !isTestEmployee(r.e.name) && r.e.status !== "inactive",
  );
  const sums = summarize(rowsM);
  const suggestions = suggestPenalties(rowsM.filter((r: any) => !br || r.e.branch === br));
  const penOf = (id: string) =>
    decided
      .filter((p) => p.emp_id === id && p.status === "approved")
      .reduce((t, p) => t + +p.amount, 0);
  const absOf = (id: string) => (sums.find((x: any) => x.e.id === id) as any)?.absent || 0;
  const adjOf = (id: string): PayAdj | undefined => (s.cfg.payAdj || {})[month]?.[id];
  const autoOf = (e: any) =>
    payrollLine(
      bonus[e.id] ? { ...e, otherAllow: num(e.otherAllow) + bonus[e.id]! } : e,
      absOf(e.id),
      advances.filter((a) => a.emp_id === e.id).reduce((t, a) => t + advanceInstallment(a, month), 0),
      penOf(e.id),
    );
  const lineOf = (e: any) => ({ e, bonus: bonus[e.id] || 0, ...applyAdj(autoOf(e), adjOf(e.id)) });
  function openEdit(e: any) {
    if (run) return void toast.error("الشهر معتمد. أعد فتحه أولاً ثم عدّل.");
    const cur: any = lineOf(e);
    setForm({ ...Object.fromEntries(ADJ_FIELDS.map(([k]) => [k, String(cur[k] ?? 0)])), net: adjOf(e.id)?.net != null ? String(cur["net"]) : "", note: adjOf(e.id)?.note || "" });
    setEditId(e.id);
  }
  async function saveAdj(reset = false) {
    const e: any = allEmps.find((x: any) => x.id === editId);
    if (!e) return;
    const auto: any = applyAdj(autoOf(e), undefined);
    const ov: PayAdj = {};
    if (!reset) {
      for (const [k] of ADJ_FIELDS) {
        const v = form[k as string];
        if (v !== "" && v != null && Number.isFinite(+v) && Math.round(+v * 100) !== Math.round((auto[k] ?? 0) * 100)) (ov as any)[k] = Math.round(+v * 100) / 100;
      }
      if (form["net"] !== "" && form["net"] != null && Number.isFinite(+form["net"]!)) ov.net = Math.round(+form["net"]! * 100) / 100;
      if (form["note"]?.trim()) ov.note = form["note"].trim();
    }
    const had = !!adjOf(editId);
    setBusy(true);
    try {
      await change(reset ? "إلغاء تعديل راتب" : "تعديل راتب", `${e.name} · ${month}`, () => {
        const all = { ...(s.cfg.payAdj || {}) };
        const m = { ...(all[month] || {}) };
        if (Object.keys(ov).length) m[editId] = ov; else delete m[editId];
        if (Object.keys(m).length) all[month] = m; else delete all[month];
        s.cfg.payAdj = all;
      });
      toast.success(reset || (!had && !Object.keys(ov).length) ? "عاد الراتب للحساب التلقائي." : "تم حفظ التعديل.");
      setEditId("");
    } catch {
      toast.error("تعذّر حفظ التعديل.");
    } finally {
      setBusy(false);
    }
  }
  // Once a month is paid, the stored payslips (what employees see) are shown instead of a live calculation.
  const paidLines = run
    ? slips
        .map((p) => {
          const e = s.emps.find((x: any) => x.id === p.emp_id) || { id: p.emp_id, name: p.emp_id, branch: "" };
          return {
            e,
            basic: +p.basic,
            housing: +p.housing,
            transport: +p.transport,
            other: +p.other_allow,
            gross: +p.gross,
            absences: +p.absence_days,
            absenceDed: +p.absence_ded,
            advance: +p.advance,
            penalties: +p.penalties,
            gosi: +((p as any).details?.gosi || 0),
            otherDed: +((p as any).details?.other_ded || 0),
            adj: !!(p as any).details?.adjusted,
            note: (p as any).details?.note || "",
            net: +p.net,
          };
        })
        .filter((l) => !br || l.e.branch === br)
    : null;
  const lines = paidLines ?? emps.map(lineOf);
  const toPay = allEmps.map(lineOf).filter((l: any) => l.gross > 0);
  const toPayTotal = toPay.reduce((t: number, l: any) => t + l.net, 0);

  async function pay() {
    setBusy(true);
    try {
      const rows = toPay.map((l: any) => ({
        emp_id: l.e.id,
        basic: l.basic,
        housing: l.housing,
        transport: l.transport,
        other_allow: l.other,
        gross: l.gross,
        absence_days: l.absences,
        absence_ded: l.absenceDed,
        advance: l.advance,
        penalties: l.penalties,
        net: l.net,
        details: { name: l.e.name, branch: l.e.branch || l.e.cat || "", gosi: l.gosi, bonus: l.bonus || 0, other_ded: l.otherDed || 0, adjusted: !!l.adj, note: l.note || "" },
      }));
      const { data, error } = await (supabase.rpc as any)("hr_close_payroll", { p_month: month, p_rows: rows, p_note: "" });
      if (error) throw error;
      toast.success(`تم اعتماد رواتب ${month}: ${data} قسيمة، ووصل كل موظف إشعار بقسيمته.`);
      setConfirm("");
      setChecked(false);
      setTick((t) => t + 1);
    } catch (e: any) {
      toast.error(/ALREADY_PAID/.test(e?.message) ? "هذا الشهر معتمد مسبقاً." : "تعذّر اعتماد الرواتب.");
    } finally {
      setBusy(false);
    }
  }
  async function reopen() {
    setBusy(true);
    try {
      const { error } = await (supabase.rpc as any)("hr_reopen_payroll", { p_month: month });
      if (error) throw error;
      toast.success("أُعيد فتح الشهر وحُذفت القسائم. عدّل ثم اعتمد من جديد.");
      setConfirm("");
      setTick((t) => t + 1);
    } catch {
      toast.error("تعذّرت إعادة الفتح.");
    } finally {
      setBusy(false);
    }
  }
  function gosiReport() {
    const rows = lines.filter((l: any) => l.gross > 0 && l.e.gosi !== false);
    if (!rows.length) return void toast.error("لا توجد رواتب لهذا الشهر.");
    const body = rows.map((l: any) => {
      const g = gosiShares({ ...l.e, salary: l.basic, housing: l.housing });
      return [l.e.name, l.e.nationalId || l.e.iqNo || "", l.e.nat || "", g.wage, g.employee, g.employer, g.total];
    });
    const sum = (i: number) => Math.round(body.reduce((t: number, r: any[]) => t + (r[i] as number), 0) * 100) / 100;
    dl(`ove-gosi-${month}`, [["الموظف", "رقم الهوية/الإقامة", "الجنسية", "الأجر الخاضع", "حصة الموظف", "حصة صاحب العمل", "الإجمالي"], ...body, ["الإجمالي", "", "", sum(3), sum(4), sum(5), sum(6)]], true);
    toast.success("تم تنزيل تقرير التأمينات (تقديري، يؤكده المحاسب).");
  }
  function sendToBank() {
    const withNet = lines.filter((l: any) => l.net > 0);
    const bad = withNet.filter((l: any) => !ibanOk(l.e.iban));
    if (!withNet.length) return void toast.error("لا توجد رواتب لهذا الشهر.");
    downloadBankFile(month, lines as any);
    if (bad.length) toast.warning(`${bad.length} موظف بدون آيبان صحيح لم يدخلوا الملف: ${bad.slice(0, 6).map((l: any) => l.e.name).join("، ")}${bad.length > 6 ? "…" : ""}`, { duration: 9000 });
    else toast.success("تم تنزيل ملف البنك.");
  }
  async function accountantBook() {
    setBusy(true);
    try {
      const adv = advances.filter((a) => advanceInstallment(a, month) > 0);
      const pen = decided.filter((p) => p.status === "approved");
      const nameOf = (id: string) => (s.emps as any[]).find((e) => e.id === id)?.name || id;
      downloadAccountantBook(month, [
        { name: "الرواتب", rows: exportRows },
        {
          name: "الغياب والتأخير",
          rows: [
            ["الموظف", "الفرع", "أيام الحضور", "مرات التأخير", "دقائق التأخير", "أيام بدون سجل"],
            ...(sums as any[]).filter((x) => !br || x.e.branch === br).map((x) => [x.e.name, x.e.branch || x.e.cat || "", x.days, x.lateDays, x.over, x.absent]),
          ],
        },
        { name: "السلف", rows: [["الموظف", "المبلغ", "عدد الأشهر", "قسط هذا الشهر"], ...adv.map((a) => [nameOf(a.emp_id), +a.amount, a.months, advanceInstallment(a, month)])] },
        { name: "الجزاءات", rows: [["الموظف", "التاريخ", "البند", "المبلغ"], ...pen.map((p) => [nameOf(p.emp_id), p.d, p.item, +p.amount])] },
      ]);
    } catch {
      toast.error("تعذّر إنشاء ملف المحاسب");
    } finally {
      setBusy(false);
    }
  }
  const missing = lines.filter((l: any) => !l.gross).length;
  const total = lines.reduce((t: number, l: any) => t + l.net, 0);
  const heads = [
    "الموظف",
    "الفرع",
    "الأساسي",
    "السكن",
    "النقل",
    "أخرى",
    "الإجمالي",
    "أيام الغياب",
    "خصم الغياب",
    "قسط السلفة",
    "الجزاءات",
    "التأمينات",
    "خصم آخر",
    "الصافي",
  ];
  const cells = (l: any) => [
    l.e.branch || l.e.cat,
    sar(l.basic),
    sar(l.housing),
    sar(l.transport),
    sar(l.other),
    sar(l.gross),
    String(l.absences),
    sar(l.absenceDed),
    sar(l.advance),
    sar(l.penalties),
    sar(l.gosi || 0),
    sar(l.otherDed || 0),
    sar(l.net),
  ];
  const exportRows = [
    heads,
    ...lines.map((l: any) => [l.e.name, ...cells(l)]),
    ["الإجمالي", "", "", "", "", "", "", "", "", "", "", "", "", sar(total)],
  ];

  // ---- readiness: everything to look at before approving ----
  const doneKeys = new Set(decided.map((p) => `${p.emp_id}|${p.d}|${p.item}`));
  const openSugg = suggestions.filter((x: any) => !doneKeys.has(x.key));
  const live = (toPay as any[]);
  const names = (l: any[], n = 5) => l.slice(0, n).map((x) => x.e.name).join("، ") + (l.length > n ? ` +${l.length - n}` : "");
  const noSalary = allEmps.map(lineOf).filter((l: any) => !l.gross);
  const noIban = live.filter((l) => l.net > 0 && !ibanOk(l.e.iban));
  const absentL = live.filter((l) => l.absences > 0);
  const changed = live.filter((l) => prev[l.e.id] != null && Math.abs(l.net - prev[l.e.id]!) >= Math.max(300, prev[l.e.id]! * 0.15));
  const newcomers = live.filter((l) => prev[l.e.id] == null && Object.keys(prev).length > 0);
  const otL = live
    .map((l: any) => ({ l, m: overtimeMinutes(rowsM as any[], l.e.id) }))
    .filter((x: any) => x.m > 0)
    .sort((a: any, b: any) => b.m - a.m);
  const otPay = (x: any) => overtimePay(x.m, num(x.l.basic));
  const pendingN = pend.leave + pend.adv + pend.perm + pend.punch + pend.swap + pend.other + pend.letter;
  const prevTotal = Object.keys(prev).length ? Object.values(prev).reduce((t, v) => t + v, 0) : null;
  const readyItems: ReadyItem[] = [
    { key: "pend", ok: !pendingN, blocking: true, title: `${pendingN} طلب ينتظر قرارك`, detail: "إجازات وسلف واستئذانات وبصمات يدوية تؤثر على الراتب", action: { label: "افتح الطلبات", to: "/inbox" } },
    { key: "pen", ok: !openSugg.length, blocking: true, title: `${openSugg.length} جزاء مقترح لم تقرر فيه`, detail: "اعتمد ما تريد خصمه، وتجاهل الباقي دفعة واحدة", action: { label: "تجاهل الكل", onClick: () => setIgnoreAll(true) } },
    { key: "sal", ok: !noSalary.length, blocking: true, title: `${noSalary.length} موظف بدون راتب مسجّل`, detail: names(noSalary), action: { label: "افتح الموظفين", to: "/employees" } },
    { key: "iban", ok: !noIban.length, blocking: false, title: `${noIban.length} موظف بدون آيبان صحيح`, detail: `لن يدخلوا ملف البنك: ${names(noIban)}`, action: { label: "افتح الموظفين", to: "/employees" } },
    { key: "abs", ok: !absentL.length, blocking: false, title: `${absentL.length} موظف عليهم خصم غياب`, detail: absentL.slice(0, 6).map((l: any) => `${l.e.name} (${l.absences} يوم)`).join("، "), action: { label: "راجع الحضور", to: "/attendance" } },
    {
      key: "ot",
      ok: !otL.length,
      blocking: false,
      title: `${otL.length} موظف بقوا بعد نهاية دوامهم (≈ ${(otL.reduce((t: number, x: any) => t + x.m, 0) / 60).toFixed(1)} ساعة)`,
      detail: `تقدير بأجر الساعة + 50%، ولا يُضاف تلقائيًا (أضفه من «تعديل ← أخرى» إن أردت): ${otL.slice(0, 4).map((x: any) => `${x.l.e.name} ${(x.m / 60).toFixed(1)} س ≈ ${sar(otPay(x))}`).join(" · ")}`,
      action: { label: "راجع الحضور", to: "/attendance" },
    },
    { key: "chg", ok: !changed.length, blocking: false, title: `${changed.length} راتب تغيّر كثيرًا عن الشهر الماضي`, detail: changed.slice(0, 5).map((l: any) => `${l.e.name}: ${sar(prev[l.e.id]!)} ← ${sar(l.net)}`).join(" · ") },
    { key: "new", ok: !newcomers.length, blocking: false, title: `${newcomers.length} موظف جديد هذا الشهر (لا قسيمة سابقة)`, detail: names(newcomers) },
  ];
  async function ignoreAllSuggestions() {
    setBusy(true);
    try {
      const rows = openSugg.map((x: any) => ({ emp_id: x.e.id, month, d: x.d, item: x.item, step: x.step, code: x.code, offence: x.offence, penalty: x.penalty, amount: 0, status: "rejected", note: "" }));
      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await penaltiesTable().insert(rows.slice(i, i + 200));
        if (error) throw error;
      }
      toast.success(`تم تجاهل ${rows.length} مقترح. الجزاءات المعتمدة سابقًا بقيت كما هي.`);
      setIgnoreAll(false);
      setTick((t) => t + 1);
    } catch {
      toast.error("تعذّر الحفظ.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageTitle sub="الراتب − خصم الغياب − قسط السلفة − الجزاءات − التأمينات (9.75% للسعوديين) = الصافي">
        مسيّر الرواتب
      </PageTitle>
      <Bar>
        <Inp
          aria-label="الشهر"
          type="month"
          className="w-auto"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
        <Sel
          aria-label="الفرع"
          className="w-auto"
          value={br}
          onChange={(e) => setBr(e.target.value)}
          options={[["", "كل الفروع"], ...s.cfg.branches]}
        />
        <Button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const html = scheduleHtml({
                title: br ? `مسيّر الرواتب · ${br}` : "مسيّر الرواتب",
                subtitle: `شهر ${month} · الإجمالي ${sar(total)} ريال`,
                heads,
                rows: lines.map((l: any) => ({
                  name: l.e.name,
                  cells: cells(l).map((t) => ({ text: t, kind: "shift" as const })),
                })),
                company: s.cfg.company || "OVE",
                generated: `صدر في ${TODAY}`,
                legend: false,
              });
              await downloadSchedulePdf(html, `ove-payroll-${br || "all"}-${month}.pdf`);
            } catch {
              toast.error("تعذّر إنشاء ملف PDF");
            } finally {
              setBusy(false);
            }
          }}
        >
          <FileText />
          {busy ? "جاري التجهيز…" : "PDF"}
        </Button>
        <Exports name={`ove-payroll-${month}`} rows={exportRows} />
        <Button variant="outline" onClick={sendToBank}>
          <Banknote />
          ملف البنك
        </Button>
        <Button variant="outline" onClick={gosiReport}>
          <FileSpreadsheet />
          تقرير التأمينات
        </Button>
        <Button variant="outline" onClick={accountantBook}>
          <FileSpreadsheet />
          ملف المحاسب
        </Button>
      </Bar>
      {Object.keys(bonus).length ? (
        <p className="mt-2 text-xs text-muted-foreground">يشمل مكافآت التقييم لهذا الشهر ({Object.keys(bonus).length} موظف) ضمن «أخرى».</p>
      ) : null}
      {!run ? <PayrollReadiness items={readyItems} total={toPayTotal} count={toPay.length} prevTotal={prevTotal} /> : null}
      {run ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-st-green/25 bg-st-green-soft px-4 py-3 text-st-green">
          <BadgeCheck className="size-5 shrink-0" />
          <span className="font-semibold">
            تم اعتماد وصرف رواتب {month} في {new Date(run.paid_at).toLocaleDateString("ar-SA", { calendar: "gregory" })} · {run.count} قسيمة ·
            الإجمالي {sar(+run.total)} ريال
          </span>
          <span className="text-sm opacity-80">كل موظف يشوف قسيمته في التطبيق.</span>
          <Button variant="outline" size="sm" className="ms-auto" onClick={() => setConfirm("reopen")}>
            <RotateCcw />
            إعادة فتح
          </Button>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-black/5 bg-card px-4 py-3 shadow-soft">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Wallet className="size-5" />
          </span>
          <div className="min-w-56 flex-1">
            <div className="font-semibold text-primary">لم تُعتمد رواتب {month} بعد</div>
            <div className="text-xs text-muted-foreground">
              بعد المراجعة اعتمدها: تُحفظ قسيمة لكل موظف ويوصله إشعار يشوف فيه تفاصيل راتبه.
            </div>
          </div>
          <Button disabled={!toPay.length} onClick={() => setConfirm("pay")} className="w-full shadow-glow sm:w-auto">
            <BadgeCheck />
            اعتماد وصرف الرواتب
          </Button>
        </div>
      )}
      {run ? <PayrollNextSteps onBank={sendToBank} onBook={accountantBook} busy={busy} /> : null}
      <Modal title="تجاهل كل المقترحات" open={ignoreAll} onClose={() => setIgnoreAll(false)}>
        <p className="text-sm text-muted-foreground">سيتم تجاهل {openSugg.length} جزاء مقترح لهذا الشهر فلا يُخصم شيء منها. الجزاءات التي اعتمدتها سابقًا لا تتأثر.</p>
        <Button className="mt-4 w-full" disabled={busy} onClick={ignoreAllSuggestions}>
          {busy ? "جاري الحفظ…" : "تأكيد التجاهل"}
        </Button>
      </Modal>
      <Modal title={`اعتماد وصرف رواتب ${month}`} open={confirm === "pay"} onClose={() => setConfirm("")}>
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-muted p-3">
              <div className="text-xs text-muted-foreground">عدد القسائم</div>
              <div className="text-2xl font-bold text-primary">{toPay.length}</div>
            </div>
            <div className="rounded-2xl bg-muted p-3">
              <div className="text-xs text-muted-foreground">إجمالي الصافي</div>
              <div className="text-2xl font-bold text-primary">{sar(toPayTotal)}</div>
            </div>
          </div>
          <p className="text-muted-foreground">
            يشمل كل الفروع (الموظفون اللي لهم راتب مسجّل فقط). القسائم تُحفظ كما هي الآن، ولو احتجت تعديل تقدر تعيد فتح الشهر.
          </p>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            راجعت الغياب والسلف والجزاءات لهذا الشهر
          </label>
          <Button className="w-full" disabled={!checked || busy} onClick={pay}>
            {busy ? "جاري الاعتماد…" : "اعتماد وإرسال القسائم للموظفين"}
          </Button>
        </div>
      </Modal>
      <Modal title={`إعادة فتح رواتب ${month}`} open={confirm === "reopen"} onClose={() => setConfirm("")}>
        <p className="text-sm text-muted-foreground">
          تُحذف قسائم هذا الشهر من التطبيق حتى تعتمدها من جديد. استخدمها فقط لتصحيح خطأ.
        </p>
        <Button variant="destructive" className="mt-4 w-full" disabled={busy} onClick={reopen}>
          إعادة فتح الشهر
        </Button>
      </Modal>
      <Modal title={`تعديل راتب ${(allEmps.find((x: any) => x.id === editId) as any)?.name || ""} · ${month}`} open={!!editId} onClose={() => setEditId("")}>
        <div className="space-y-4 text-sm">
          <p className="text-muted-foreground">عدّل أي رقم تريده. الصافي يُحسب تلقائياً من الأرقام، أو اكتب صافياً يدوياً في الخانة الأخيرة. ما لا تغيّره يبقى تلقائياً.</p>
          <Grid>
            {ADJ_FIELDS.map(([k, label]) => (
              <F key={k} label={label}>
                <Inp type="number" step="0.01" min="0" inputMode="decimal" value={form[k] ?? ""} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
              </F>
            ))}
            <F label="الصافي يدوياً (اتركه فارغاً للحساب التلقائي)" wide>
              <Inp type="number" step="0.01" inputMode="decimal" value={form["net"] ?? ""} onChange={(e) => setForm({ ...form, net: e.target.value })} />
            </F>
            <F label="ملاحظة (اختياري)" wide>
              <Inp value={form["note"] ?? ""} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </F>
          </Grid>
          <div className="flex gap-2">
            <Button className="flex-1" disabled={busy} onClick={() => saveAdj(false)}>{busy ? "جاري الحفظ…" : "حفظ التعديل"}</Button>
            {adjOf(editId) ? <Button variant="outline" disabled={busy} onClick={() => saveAdj(true)}>رجوع للتلقائي</Button> : null}
          </div>
        </div>
      </Modal>
      {missing ? (
        <p className="mt-3 text-sm text-st-orange">
          {missing} موظف بدون راتب مسجل. أضف الراتب والبدلات من نموذج الموظف (الموظفون ← تعديل).
        </p>
      ) : null}
      <div className="mt-4">
        <Table cards={false} heads={[...heads, "تعديل"]} empty={!lines.length}>
          {lines.map((l: any) => (
            <tr key={l.e.id}>
              <td className="font-semibold whitespace-nowrap">
                {l.e.name}
                {l.adj ? <span title={l.note || "معدّل يدوياً"} className="ms-1 rounded-full bg-st-orange-soft px-1.5 text-[10px] font-bold text-st-orange">معدّل</span> : null}
              </td>
              {cells(l).map((t, i) => (
                <td
                  key={i}
                  className={i === 12 ? "font-bold" : i >= 7 && i <= 11 ? "text-st-red" : undefined}
                >
                  {t}
                </td>
              ))}
              <td>
                <Button variant="outline" size="sm" onClick={() => openEdit(l.e)} aria-label="تعديل">
                  <Pencil />
                  تعديل
                </Button>
              </td>
            </tr>
          ))}
          <tr>
            <td className="font-bold">الإجمالي</td>
            <td colSpan={12} />
            <td className="font-bold">
              <Tag c="t-g">{sar(total)}</Tag>
            </td>
            <td />
          </tr>
        </Table>
      </div>
      <details className="group mt-6 rounded-2xl border border-black/5 bg-card shadow-soft" open={false}>
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold text-primary">
          <span className="transition group-open:rotate-90">‹</span>
          الجزاءات {suggestions.length ? <span className="rounded-full bg-st-orange-soft px-2 text-xs text-st-orange">{suggestions.length} مقترح للمراجعة</span> : null}
          {decided.filter((p) => p.status === "approved").length ? <span className="rounded-full bg-muted px-2 text-xs text-muted-foreground">{decided.filter((p) => p.status === "approved").length} معتمد</span> : null}
          <span className="ms-auto text-xs font-normal text-muted-foreground">راجعها قبل اعتماد الرواتب</span>
        </summary>
        <div className="px-2 pb-3 md:px-4">
          <PenaltiesPanel month={month} suggestions={suggestions} decided={decided} onChange={() => setTick((t) => t + 1)} />
        </div>
      </details>
      <p className="mt-4 text-xs text-muted-foreground">
        خصم الغياب = (الإجمالي ÷ 30) × أيام الغياب غير المبرر. الجزاءات = المعتمدة فقط. قسط السلفة
        يبدأ من الشهر التالي لاعتمادها. القسائم تصل للموظفين فقط بعد «اعتماد وصرف الرواتب».
      </p>
    </>
  );
}
