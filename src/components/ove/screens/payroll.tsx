/* eslint-disable @typescript-eslint/no-explicit-any -- the shared HR store is untyped (engine port) */
import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/lib/store";
import { TODAY, monthRows } from "@/lib/engine";
import { summarize } from "@/lib/hr";
import { downloadSchedulePdf, isTestEmployee, scheduleHtml } from "@/lib/schedule-pdf";
import { PageTitle, Bar, Inp, Sel, Tag } from "../ui";
import { Table, Exports } from "./shared";
import { suggestPenalties } from "@/lib/penalties";
import { PenaltiesPanel, penaltiesTable, type PenaltyRow } from "./penalties-panel";

type Adv = {
  emp_id: string;
  amount: number | string;
  months: number;
  status: string;
  decided_at: string | null;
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

/** Absence deduction: daily wage = monthly gross / 30 (Saudi labour practice), per unexcused absence day. */
export function payrollLine(e: any, absences: number, advance: number, penalties = 0) {
  const basic = num(e.salary),
    housing = num(e.housing),
    transport = num(e.transport),
    other = num(e.otherAllow);
  const gross = basic + housing + transport + other;
  const absenceDed = Math.round((gross / 30) * absences * 100) / 100;
  return {
    basic,
    housing,
    transport,
    other,
    gross,
    absences,
    absenceDed,
    advance,
    net: Math.round((gross - absenceDed - advance) * 100) / 100,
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

  useEffect(() => {
    (supabase.from as any)("advance_requests")
      .select("emp_id,amount,months,status,decided_at")
      .eq("status", "approved")
      .then(({ data }: { data: Adv[] | null }) => setAdvances(data || []));
  }, []);
  useEffect(() => {
    penaltiesTable()
      .select("id,emp_id,d,item,status,penalty,offence,amount")
      .eq("month", month)
      .then(({ data, error }: { data: PenaltyRow[] | null; error: unknown }) =>
        setDecided(error ? [] : data || []),
      );
  }, [month, tick]);

  const emps = s.emps.filter(
    (e: any) => e.status !== "inactive" && !isTestEmployee(e.name) && (!br || e.branch === br),
  );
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
  const lines = emps.map((e: any) => ({
    e,
    ...payrollLine(
      e,
      absOf(e.id),
      advances
        .filter((a) => a.emp_id === e.id)
        .reduce((t, a) => t + advanceInstallment(a, month), 0),
    ),
  }));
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
    sar(l.net),
  ];
  const exportRows = [
    heads,
    ...lines.map((l: any) => [l.e.name, ...cells(l)]),
    ["الإجمالي", "", "", "", "", "", "", "", "", "", "", sar(total)],
  ];

  return (
    <>
      <PageTitle sub="الراتب − خصم الغياب − قسط السلفة − الجزاءات = الصافي">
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
      </Bar>
      {missing ? (
        <p className="mt-3 text-sm text-st-orange">
          {missing} موظف بدون راتب مسجل. أضف الراتب والبدلات من نموذج الموظف (الموظفون ← تعديل).
        </p>
      ) : null}
      <div className="mt-4">
        <PenaltiesPanel
          month={month}
          suggestions={suggestions}
          decided={decided}
          onChange={() => setTick((t) => t + 1)}
        />
        <Table heads={heads} empty={!lines.length}>
          {lines.map((l: any) => (
            <tr key={l.e.id}>
              <td className="font-semibold whitespace-nowrap">{l.e.name}</td>
              {cells(l).map((t, i) => (
                <td
                  key={i}
                  className={i === 10 ? "font-bold" : i >= 7 && i <= 9 ? "text-st-red" : undefined}
                >
                  {t}
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <td className="font-bold">الإجمالي</td>
            <td colSpan={10} />
            <td className="font-bold">
              <Tag c="t-g">{sar(total)}</Tag>
            </td>
          </tr>
        </Table>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        خصم الغياب = (الإجمالي ÷ 30) × أيام الغياب غير المبرر. الجزاءات = المعتمدة فقط. قسط السلفة
        يبدأ من الشهر التالي لاعتمادها. المسيّر للمراجعة ولا يُرسل للموظفين.
      </p>
    </>
  );
}
