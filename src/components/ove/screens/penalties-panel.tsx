/* eslint-disable @typescript-eslint/no-explicit-any -- the shared HR store is untyped (engine port) */
import { useState } from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Suggestion } from "@/lib/penalties";
import { useStore } from "@/lib/store";
import { Card, Tag } from "../ui";
import { Table } from "./shared";

export type PenaltyRow = {
  id: string;
  emp_id: string;
  d: string;
  item: number;
  status: string;
  penalty: string;
  offence: string;
  amount: number | string;
};
// penalties is created by the employee-app SQL (010) and is not in the generated types yet.
export const penaltiesTable = () => (supabase.from as any)("penalties");

const STEP = ["", "الأولى", "الثانية", "الثالثة", "الرابعة"];

/** Suggested penalties for the month (policy, timing section) for HR to approve or dismiss. */
export function PenaltiesPanel({
  month,
  suggestions,
  decided,
  onChange,
}: {
  month: string;
  suggestions: Suggestion[];
  decided: PenaltyRow[];
  onChange: () => void;
}) {
  const s = useStore();
  const nameOf = (id: string) => s.emps.find((e: any) => e.id === id)?.name || id;
  const [busy, setBusy] = useState("");
  const done = new Set(decided.map((p) => `${p.emp_id}|${p.d}|${p.item}`));
  const open = suggestions.filter((x) => !done.has(x.key));
  const approved = decided.filter((p) => p.status === "approved");

  async function decide(x: Suggestion, approve: boolean) {
    const note = approve ? window.prompt("ملاحظة للموظف (اختياري)") : "";
    if (note === null) return;
    setBusy(x.key);
    try {
      const { error } = await penaltiesTable().insert({
        emp_id: x.e.id,
        month,
        d: x.d,
        item: x.item,
        step: x.step,
        code: x.code,
        offence: x.offence,
        penalty: x.penalty,
        amount: approve ? x.amount : 0,
        status: approve ? "approved" : "rejected",
        note: (note || "").trim(),
      });
      if (error) {
        toast.error("تعذّر الحفظ. تأكد من تفعيل الجزاءات (SQL 010).");
        return;
      }
      toast.success(approve ? "تم اعتماد الجزاء وإشعار الموظف" : "تم تجاهل المقترح");
      onChange();
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      {open.length ? (
        <Card title={`جزاءات مقترحة حسب اللائحة · ${open.length}`} warn className="mb-6">
          <Table heads={["الموظف", "اليوم", "المخالفة", "المرة", "الجزاء المقترح", "المبلغ", ""]}>
            {open.map((x) => (
              <tr key={x.key}>
                <td className="font-semibold whitespace-nowrap">{x.e.name}</td>
                <td className="whitespace-nowrap">{x.d}</td>
                <td className="text-sm">{x.offence}</td>
                <td>{STEP[x.step]}</td>
                <td>
                  <Tag c={x.code === "W" ? "t-o" : "t-r"}>{x.penalty}</Tag>
                </td>
                <td>{x.amount ? x.amount.toFixed(2) : "—"}</td>
                <td>
                  <div className="flex gap-2">
                    <Button size="sm" disabled={busy === x.key} onClick={() => decide(x, true)}>
                      <Check />
                      اعتماد
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy === x.key}
                      onClick={() => decide(x, false)}
                    >
                      <X />
                      تجاهل
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
          <p className="mt-2 text-xs text-muted-foreground">
            المقترحات من قسم مواعيد العمل في لائحة الجزاءات، بعد سماح 20 دقيقة. المرة تُحسب من تكرار
            نفس المخالفة خلال الشهر. المبلغ صفر إذا لم يُسجّل راتب الموظف.
          </p>
        </Card>
      ) : null}
      {approved.length ? (
        <Card title={`الجزاءات المعتمدة هذا الشهر · ${approved.length}`} className="mb-6">
          <Table heads={["الموظف", "اليوم", "المخالفة", "الجزاء", "المبلغ"]}>
            {approved.map((p) => (
              <tr key={p.id}>
                <td>{nameOf(p.emp_id)}</td>
                <td>{p.d}</td>
                <td className="text-sm">{p.offence}</td>
                <td>{p.penalty}</td>
                <td>{(+p.amount).toFixed(2)}</td>
              </tr>
            ))}
          </Table>
        </Card>
      ) : null}
    </>
  );
}
