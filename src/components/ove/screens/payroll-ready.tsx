import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, ChevronLeft, Download, FileSpreadsheet, Banknote } from "lucide-react";
import { Button } from "@/components/ui/button";

export type ReadyItem = {
  key: string;
  ok: boolean;
  /** true = must be handled before approving; false = just look at it */
  blocking?: boolean;
  title: string;
  detail?: ReactNode;
  action?: { label: string; to?: "/inbox" | "/attendance" | "/employees" | "/leave"; onClick?: () => void };
};

const sar = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** One glance before approving payroll: everything that needs attention, with a button to fix it, or a green «ready». */
export function PayrollReadiness({ items, total, count, prevTotal }: { items: ReadyItem[]; total: number; count: number; prevTotal: number | null }) {
  const blockers = items.filter((i) => !i.ok && i.blocking);
  const notes = items.filter((i) => !i.ok && !i.blocking);
  const ready = !blockers.length;
  const delta = prevTotal ? total - prevTotal : null;
  return (
    <section className={`mt-4 rounded-2xl border px-4 py-4 shadow-soft ${ready ? "border-st-green/30 bg-st-green-soft" : "border-st-orange/30 bg-card"}`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className={`inline-flex size-11 items-center justify-center rounded-2xl ${ready ? "bg-st-green text-white" : "bg-st-orange-soft text-st-orange"}`}>
          {ready ? <CheckCircle2 className="size-6" /> : <AlertTriangle className="size-6" />}
        </span>
        <div className="min-w-48 flex-1">
          <div className={`text-lg font-bold ${ready ? "text-st-green" : "text-primary"}`}>
            {ready ? "الرواتب جاهزة للاعتماد" : `${blockers.length} ${blockers.length === 1 ? "أمر يحتاج" : "أمور تحتاج"} انتباهك قبل الاعتماد`}
          </div>
          <div className="text-sm text-muted-foreground">
            {count} موظف · الصافي {sar(total)} ريال
            {delta != null ? <span className={delta > 0 ? "text-st-orange" : "text-st-green"}> · {delta > 0 ? "أعلى" : "أقل"} من الشهر الماضي بـ {sar(Math.abs(delta))}</span> : null}
          </div>
        </div>
      </div>
      {blockers.length ? (
        <ul className="mt-3 space-y-2">
          {blockers.map((i) => <Item key={i.key} i={i} />)}
        </ul>
      ) : null}
      {notes.length ? (
        <>
          <div className="mt-4 text-xs font-semibold text-muted-foreground">للاطلاع (لا تمنع الاعتماد)</div>
          <ul className="mt-2 space-y-2">
            {notes.map((i) => <Item key={i.key} i={i} />)}
          </ul>
        </>
      ) : null}
    </section>
  );
}

function Item({ i }: { i: ReadyItem }) {
  const act = i.action;
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-xl bg-background/70 px-3 py-2">
      <span className={`size-2 shrink-0 rounded-full ${i.blocking ? "bg-st-red" : "bg-st-orange"}`} />
      <div className="min-w-40 flex-1 text-sm">
        <div className="font-semibold">{i.title}</div>
        {i.detail ? <div className="text-xs text-muted-foreground">{i.detail}</div> : null}
      </div>
      {act ? (
        act.to ? (
          <Button asChild size="sm" variant="outline">
            <Link to={act.to}>
              {act.label}
              <ChevronLeft />
            </Link>
          </Button>
        ) : (
          <Button size="sm" variant="outline" onClick={act.onClick}>
            {act.label}
          </Button>
        )
      ) : null}
    </li>
  );
}

/** After approval: the next steps, in order, one tap each. */
export function PayrollNextSteps({ onBank, onBook, busy }: { onBank: () => void; onBook: () => void; busy: boolean }) {
  return (
    <section className="mt-3 rounded-2xl border border-black/5 bg-card px-4 py-3 shadow-soft">
      <div className="mb-2 text-sm font-semibold text-primary">الخطوات التالية</div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button onClick={onBank} className="justify-start">
          <Banknote />
          1) نزّل ملف البنك وارفعه في بوابة البنك
        </Button>
        <Button variant="outline" onClick={onBook} disabled={busy} className="justify-start">
          <FileSpreadsheet />
          2) أرسل ملف المحاسب
        </Button>
      </div>
      <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
        <Download className="size-3" /> الموظفون استلموا قسائمهم في التطبيق تلقائيًا.
      </p>
    </section>
  );
}
