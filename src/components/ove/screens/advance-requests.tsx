import { useCallback, useEffect, useState } from "react";
import { askNote } from "../note-dialog";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/lib/store";
import { Card, Tag } from "../ui";
import { Table } from "./shared";

type Adv = {
  id: string;
  emp_id: string;
  amount: number | string;
  months: number;
  reason: string;
  status: "pending" | "approved" | "rejected";
  decision_note: string;
  decided_at: string | null;
  created_at: string;
};

// advance_requests is created by the employee-app SQL (008) and is not in the generated types yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = () => (supabase.from as any)("advance_requests");

const sar = (v: number | string) => Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 });

/** Salary-advance requests from the employee app: decide pending ones, and keep a record of past ones. */
export function AdvanceRequests() {
  const s = useStore();
  const [rows, setRows] = useState<Adv[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState("");
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await table()
      .select("id,emp_id,amount,months,reason,status,decision_note,decided_at,created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) {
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
  const nameOf = (id: string) => s.emps.find((e: any) => e.id === id)?.name || id;
  const pending = rows.filter((r) => r.status === "pending").reverse();
  const past = rows.filter((r) => r.status !== "pending");
  const approvedTotal = past
    .filter((r) => r.status === "approved")
    .reduce((t, r) => t + Number(r.amount), 0);

  async function decide(r: Adv, approve: boolean) {
    const note = await askNote({
      title: approve ? "الموافقة على السلفة" : "رفض السلفة",
      hint: approve ? "مثال: تُخصم من راتب ديسمبر ويناير" : "اذكر السبب ليصل الموظف مع الإشعار.",
      approve,
    });
    if (note === null) return;
    setBusy(r.id);
    try {
      const { error } = await table()
        .update({ status: approve ? "approved" : "rejected", decision_note: note.trim() })
        .eq("id", r.id);
      if (error) {
        toast.error("تعذّر تحديث حالة الطلب");
        return;
      }
      toast.success(approve ? "تمت الموافقة وإشعار الموظف" : "تم الرفض وإشعار الموظف");
      await load();
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      {pending.length ? (
        <Card title={`طلبات سلفة من تطبيق الموظفين · ${pending.length}`} warn className="mb-6">
          <Table cards="always" heads={["الموظف", "المبلغ", "السداد", "القسط الشهري", "السبب", "تاريخ الطلب", ""]}>
            {pending.map((r) => (
              <tr key={r.id}>
                <td className="font-semibold">{nameOf(r.emp_id)}</td>
                <td className="font-semibold">{sar(r.amount)} ريال</td>
                <td>{r.months} شهر</td>
                <td>{sar(Number(r.amount) / r.months)} ريال</td>
                <td className="max-w-48 whitespace-normal text-sm">{r.reason}</td>
                <td>{r.created_at.slice(0, 10)}</td>
                <td>
                  <div className="flex gap-2">
                    <Button size="sm" disabled={busy === r.id} onClick={() => decide(r, true)}>
                      <Check />
                      موافقة
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy === r.id}
                      onClick={() => decide(r, false)}
                    >
                      <X />
                      رفض
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      ) : null}
      {past.length ? (
        <Card title={`سجل السلف · المعتمد ${sar(approvedTotal)} ريال`} className="mb-6">
          <Table heads={["الموظف", "المبلغ", "السداد", "الحالة", "ملاحظة الإدارة", "التاريخ"]}>
            {(showAll ? past : past.slice(0, 5)).map((r) => (
              <tr key={r.id}>
                <td>{nameOf(r.emp_id)}</td>
                <td>{sar(r.amount)} ريال</td>
                <td>{r.months} شهر</td>
                <td>
                  <Tag c={r.status === "approved" ? "t-g" : "t-r"}>
                    {r.status === "approved" ? "معتمدة" : "مرفوضة"}
                  </Tag>
                </td>
                <td className="max-w-56 whitespace-normal text-sm">{r.decision_note}</td>
                <td>{(r.decided_at || r.created_at).slice(0, 10)}</td>
              </tr>
            ))}
          </Table>
          {past.length > 5 ? (
            <Button
              variant="ghost"
              size="sm"
              className="mt-2"
              onClick={() => setShowAll((v) => !v)}
            >
              {showAll ? "عرض أقل" : `عرض الكل (${past.length})`}
            </Button>
          ) : null}
        </Card>
      ) : null}
    </>
  );
}
