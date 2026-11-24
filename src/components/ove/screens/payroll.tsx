/* eslint-disable @typescript-eslint/no-explicit-any -- the shared HR store is untyped (engine port) */
import { useEffect, useState } from "react";
import { BadgeCheck, Banknote, FileSpreadsheet, FileText, RotateCcw, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/lib/store";
import { TODAY, monthRows } from "@/lib/engine";
import { summarize } from "@/lib/hr";
import { downloadSchedulePdf, isTestEmployee, scheduleHtml } from "@/lib/schedule-pdf";
import { PageTitle, Bar, Inp, Sel, Tag, Modal } from "../ui";
import { Table, Exports } from "./shared";
import { suggestPenalties } from "@/lib/penalties";
import { downloadAccountantBook, downloadBankFile, ibanOk } from "@/lib/bank";
import { PenaltiesPanel, penaltiesTable, type PenaltyRow } from "./penalties-panel";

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
  const lineOf = (e: any) => ({
    e,
    bonus: bonus[e.id] || 0,
    ...payrollLine(
      bonus[e.id] ? { ...e, otherAllow: num(e.otherAllow) + bonus[e.id]! } : e,
      absOf(e.id),
      advances.filter((a) => a.emp_id === e.id).reduce((t, a) => t + advanceInstallment(a, month), 0),
      penOf(e.id),
    ),
  });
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
        details: { name: l.e.name, branch: l.e.branch || l.e.cat || "", gosi: l.gosi, bonus: l.bonus || 0 },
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
    sar(l.net),
  ];
  const exportRows = [
    heads,
    ...lines.map((l: any) => [l.e.name, ...cells(l)]),
    ["الإجمالي", "", "", "", "", "", "", "", "", "", "", "", "", sar(total)],
  ];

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
        <Button variant="outline" onClick={accountantBook}>
          <FileSpreadsheet />
          ملف المحاسب
        </Button>
      </Bar>
      {Object.keys(bonus).length ? (
        <p className="mt-2 text-xs text-muted-foreground">يشمل مكافآت التقييم لهذا الشهر ({Object.keys(bonus).length} موظف) ضمن «أخرى».</p>
      ) : null}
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
      {missing ? (
        <p className="mt-3 text-sm text-st-orange">
          {missing} موظف بدون راتب مسجل. أضف الراتب والبدلات من نموذج الموظف (الموظفون ← تعديل).
        </p>
      ) : null}
      <div className="mt-4">
        <Table cards={false} heads={heads} empty={!lines.length}>
          {lines.map((l: any) => (
            <tr key={l.e.id}>
              <td className="font-semibold whitespace-nowrap">{l.e.name}</td>
              {cells(l).map((t, i) => (
                <td
                  key={i}
                  className={i === 11 ? "font-bold" : i >= 7 && i <= 10 ? "text-st-red" : undefined}
                >
                  {t}
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <td className="font-bold">الإجمالي</td>
            <td colSpan={11} />
            <td className="font-bold">
              <Tag c="t-g">{sar(total)}</Tag>
            </td>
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
