import { useCallback, useEffect, useState } from "react";
import { askNote } from "../note-dialog";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/lib/store";
import { branchOn, cellOf } from "@/lib/engine";
import { change, guardDates } from "@/lib/hr";
import { Card } from "../ui";
import { Table } from "./shared";
import { MGR_COLS, MgrOpinion, type MgrFields } from "./mgr-opinion";

type Swap = {
  id: string;
  requester_emp: string;
  colleague_emp: string;
  d: string;
  note: string;
  created_at: string;
} & MgrFields;

// shift_swaps is created by the employee-app phase-2 SQL and is not in the generated types yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = () => (supabase.from as any)("shift_swaps");

/** Pending shift-swap requests from the employee app. Approving swaps both employees' shifts for that day. */
export function SwapRequests() {
  const s = useStore();
  const [rows, setRows] = useState<Swap[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    let res = await table().select("id,requester_emp,colleague_emp,d,note,created_at,${MGR_COLS}")
      .eq("status", "pending")
      .order("d", { ascending: true });
    if (res.error) res = await table().select("id,requester_emp,colleague_emp,d,note,created_at")
      .eq("status", "pending")
      .order("d", { ascending: true });
    const { data, error } = res;
    if (error) {
      // Table not created yet: hide the panel instead of showing an error.
      setMissing(true);
      return;
    }
    setRows(data || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (missing || !rows || !rows.length) return null;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const emp = (id: string) => s.emps.find((e: any) => e.id === id);
  const nameOf = (id: string) => emp(id)?.name || id;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const label = (c: any) =>
    !c ? "—" : c.t === "off" ? "راحة" : c.t === "leave" ? "إجازة" : `${c.in} ← ${c.out}`;

  async function setStatus(id: string, status: "approved" | "rejected", note = "") {
    const { error } = await table().update({ status, decision_note: note }).eq("id", id);
    if (error) {
      toast.error("تعذّر تحديث حالة الطلب");
      return false;
    }
    return true;
  }

  async function approve(r: Swap) {
    const a = emp(r.requester_emp);
    const b = emp(r.colleague_emp);
    if (!a || !b) {
      toast.error("أحد الموظفين غير موجود");
      return;
    }
    if (!guardDates([r.d])) return;
    const ca = cellOf(a, r.d);
    const cb = cellOf(b, r.d);
    if (ca?.t === "leave" || cb?.t === "leave") {
      toast.error("أحد الموظفين في إجازة هذا اليوم. ارفض الطلب أو عدّل الإجازة أولاً.");
      return;
    }
    // Each takes the other's day; if branches differ, the cell records the branch they will work at.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cell = (c: any, who: any, from: any, note: string) => {
      const workBranch = branchOn(from, r.d);
      return {
        t: c ? c.t : "off",
        in: c && c.t === "shift" ? c.in : "",
        out: c && c.t === "shift" ? c.out : "",
        br: c && c.t === "shift" && workBranch !== branchOn(who, r.d) ? workBranch : "",
        note,
      };
    };
    setBusy(r.id);
    try {
      const ok = await change("اعتماد تبديل دوام", `${a.name} ⇄ ${b.name} · ${r.d}`, () => {
        s.roster[a.id + "|" + r.d] = cell(cb, a, b, `تبديل مع ${b.name}`);
        s.roster[b.id + "|" + r.d] = cell(ca, b, a, `تبديل مع ${a.name}`);
      });
      if (!ok) return;
      if (await setStatus(r.id, "approved")) toast.success("تم التبديل وإشعار الموظفين");
      await load();
    } finally {
      setBusy("");
    }
  }

  async function reject(r: Swap) {
    const note = await askNote({ title: "رفض تبديل الدوام", approve: false });
    if (note === null) return;
    setBusy(r.id);
    try {
      if (await setStatus(r.id, "rejected", note)) toast.success("تم رفض الطلب وإشعار الموظف");
      await load();
    } finally {
      setBusy("");
    }
  }

  return (
    <Card title={`طلبات تبديل دوام من تطبيق الموظفين · ${rows.length}`} warn className="mb-6">
      <Table cards="always" heads={["اليوم", "الموظف ودوام", "الزميل ودوام", "ملاحظة", "رأي المدير", ""]}>
        {rows.map((r) => {
          const a = emp(r.requester_emp);
          const b = emp(r.colleague_emp);
          return (
            <tr key={r.id}>
              <td>{r.d}</td>
              <td>
                <div className="font-semibold">{nameOf(r.requester_emp)}</div>
                <span className="text-xs text-muted-foreground">
                  {a ? label(cellOf(a, r.d)) : "—"}
                </span>
              </td>
              <td>
                <div className="font-semibold">{nameOf(r.colleague_emp)}</div>
                <span className="text-xs text-muted-foreground">
                  {b ? label(cellOf(b, r.d)) : "—"}
                </span>
              </td>
              <td className="max-w-48 whitespace-normal text-sm">{r.note}</td>
              <td>
                <MgrOpinion r={r} />
              </td>
              <td>
                <div className="flex gap-2">
                  <Button size="sm" disabled={busy === r.id} onClick={() => approve(r)}>
                    <Check />
                    موافقة
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy === r.id}
                    onClick={() => reject(r)}
                  >
                    <X />
                    رفض
                  </Button>
                </div>
              </td>
            </tr>
          );
        })}
      </Table>
    </Card>
  );
}
