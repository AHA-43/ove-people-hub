/* eslint-disable @typescript-eslint/no-explicit-any -- the shared HR store is untyped (engine port) */
import { useEffect, useState } from "react";
import { CalendarCheck2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { TODAY } from "@/lib/engine";
import { change } from "@/lib/hr";
import { isTestEmployee } from "@/lib/schedule-pdf";
import { useStore } from "@/lib/store";
import { Exports, Table } from "./shared";
import { F, Inp, Modal, Note } from "../ui";
import { cn } from "@/lib/utils";

type Bal = {
  emp_id: string;
  since: string | null;
  opening: number | null;
  base_rate: number;
  rate: number;
  accrued: number | null;
  used: number | null;
  pending: number;
  balance: number | null;
  service_years: number | null;
};
const f1 = (v: number | null | undefined) => (v === null || v === undefined ? "—" : (Math.round(+v * 10) / 10).toString());

/**
 * Annual-leave balances computed by the server (hr_leave_balances, 014): accrual since the opening balance
 * (or the start date), 21 days/year (30 from the fifth year), minus annual leave recorded since then.
 */
export function LeaveBalances() {
  const s = useStore();
  const [rows, setRows] = useState<Bal[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<{ id: string; name: string; d: string; days: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const sig = `${s.leaves.length}|${s.emps.map((e: any) => `${e.start}${e.annual}${e.leaveOpening?.d ?? ""}${e.leaveOpening?.days ?? ""}`).join()}`;

  useEffect(() => {
    let alive = true;
    (supabase.rpc as any)("hr_leave_balances").then(({ data, error }: { data: Bal[] | null; error: unknown }) => {
      if (!alive) return;
      if (error) setFailed(true);
      else setRows(data || []);
    });
    return () => {
      alive = false;
    };
  }, [sig]);

  if (failed) return null;
  const byId = new Map((rows || []).map((r) => [r.emp_id, r]));
  const emps = s.emps.filter((e: any) => e.status !== "inactive" && !isTestEmployee(e.name));
  const heads = ["الموظف", "الاستحقاق", "يُحتسب من", "افتتاحي", "مكتسب", "مستخدم", "معلّق", "الرصيد", ""];

  return (
    <section className="mt-8">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-bold text-primary">
        <CalendarCheck2 className="size-5 text-sage" />
        أرصدة الإجازة السنوية
      </h2>
      <p className="mb-3 text-sm text-muted-foreground">
        تُحتسب تلقائياً يومياً: 21 يوماً في السنة (30 بعد إتمام 5 سنوات)، ناقص الإجازات السنوية المسجّلة. أدخل «رصيداً افتتاحياً» بتاريخ
        معيّن للموظفين القدامى، ويُحتسب ما بعده تلقائياً.
      </p>
      <div className="mb-3">
        <Exports
          name="ove-leave-balances"
          rows={[heads.slice(0, 8), ...emps.map((e: any) => {
            const b = byId.get(e.id);
            return [e.name, b?.rate ?? "", b?.since ?? "", b?.opening ?? "", b?.accrued ?? "", b?.used ?? "", b?.pending ?? "", b?.balance ?? ""];
          })]}
        />
      </div>
      <Table cards={false} heads={heads} empty={!emps.length}>
        {emps.map((e: any) => {
          const b = byId.get(e.id);
          const low = b?.balance !== null && b?.balance !== undefined && b.balance < 0;
          return (
            <tr key={e.id}>
              <td className="font-medium">
                {e.name}
                <div className="text-xs text-muted-foreground">{e.branch || e.cat}</div>
              </td>
              <td className="whitespace-nowrap">{b ? `${b.rate} يوم` : "…"}</td>
              <td className="whitespace-nowrap">{b?.since ?? <span className="text-xs text-st-orange">تاريخ المباشرة غير مسجّل</span>}</td>
              <td>{e.leaveOpening ? f1(b?.opening) : "—"}</td>
              <td>{f1(b?.accrued)}</td>
              <td>{f1(b?.used)}</td>
              <td>{b?.pending ? <span className="text-gold">{b.pending}</span> : "—"}</td>
              <td>
                <span className={cn("inline-flex min-w-12 justify-center rounded-full px-2.5 py-0.5 text-sm font-bold", low ? "bg-st-red-soft text-st-red" : "bg-st-green-soft text-st-green")}>
                  {f1(b?.balance)}
                </span>
              </td>
              <td>
                <Button
                  size="icon"
                  variant="ghost"
                  title="الرصيد الافتتاحي"
                  aria-label="الرصيد الافتتاحي"
                  onClick={() => setDraft({ id: e.id, name: e.name, d: e.leaveOpening?.d || `${TODAY.slice(0, 4)}-01-01`, days: String(e.leaveOpening?.days ?? "") })}
                >
                  <Pencil />
                </Button>
              </td>
            </tr>
          );
        })}
      </Table>
      <Modal title={`الرصيد الافتتاحي · ${draft?.name ?? ""}`} open={!!draft} onClose={() => setDraft(null)}>
        {draft && (
          <form
            className="space-y-4"
            onSubmit={async (ev) => {
              ev.preventDefault();
              setBusy(true);
              const days = draft.days.trim() === "" ? null : Number(draft.days);
              const ok = await change("رصيد إجازة افتتاحي", draft.name, () => {
                const e = s.emps.find((x: any) => x.id === draft.id);
                if (!e) return;
                if (days === null || !Number.isFinite(days)) delete e.leaveOpening;
                else e.leaveOpening = { d: draft.d, days };
              });
              setBusy(false);
              if (ok) setDraft(null);
            }}
          >
            <F label="بتاريخ">
              <Inp type="date" required value={draft.d} onChange={(e) => setDraft({ ...draft, d: e.target.value })} />
            </F>
            <F label="الرصيد في هذا التاريخ (يوم)">
              <Inp type="number" step="0.5" value={draft.days} placeholder="مثلاً 12" onChange={(e) => setDraft({ ...draft, days: e.target.value })} />
            </F>
            <Note>اتركه فارغاً لحذف الرصيد الافتتاحي والرجوع للحساب من تاريخ المباشرة. الإجازات المسجّلة قبل هذا التاريخ لا تُخصم مرة ثانية.</Note>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "جاري الحفظ…" : "حفظ"}
            </Button>
          </form>
        )}
      </Modal>
    </section>
  );
}
