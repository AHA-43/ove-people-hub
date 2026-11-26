/* eslint-disable @typescript-eslint/no-explicit-any -- the shared HR store is untyped (engine port) */
import { useState } from "react";
import { askNote } from "../note-dialog";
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
  const groups = [...open.reduce((m, x) => m.set(x.e.id, [...(m.get(x.e.id) || []), x]), new Map<string, Suggestion[]>())].sort(
    (a, b) => b[1].length - a[1].length,
  );

  const rowOf = (x: Suggestion, approve: boolean, note: string) => ({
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
    note: note.trim(),
  });

  /** Approve or dismiss every open suggestion of one employee at once. */
  async function decideAll(list: Suggestion[], approve: boolean) {
    const name = list[0]?.e.name ?? "";
    if (!window.confirm(`${approve ? "اعتماد" : "تجاهل"} كل مقترحات ${name} (${list.length})؟`)) return;
    const k = "all|" + list[0]?.e.id;
    setBusy(k);
    try {
      const { error } = await penaltiesTable().insert(list.map((x) => rowOf(x, approve, "")));
      if (error) return void toast.error("تعذّر الحفظ.");
      toast.success(approve ? `تم اعتماد ${list.length} جزاء وإشعار الموظف` : `تم تجاهل ${list.length} مقترح`);
      onChange();
    } finally {
      setBusy("");
    }
  }

  async function decide(x: Suggestion, approve: boolean) {
    const note = approve ? await askNote({ title: "اعتماد الجزاء", hint: "تصل ملاحظتك للموظف مع الإشعار.", approve: true }) : "";
    if (note === null) return;
    setBusy(x.key);
    try {
      const { error } = await penaltiesTable().insert(rowOf(x, approve, note || ""));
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
          <div className="divide-y divide-black/5">
            {groups.map(([eid, list]) => {
              const total = list.reduce((t, x) => t + (x.amount || 0), 0);
              const worst = list.reduce((w, x) => (x.step > w.step ? x : w), list[0]!);
              return (
                <details key={eid} className="group py-1">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-black/[0.03]">
                    <span className="text-muted-foreground transition group-open:rotate-90">‹</span>
                    <span className="min-w-28 font-semibold">{list[0]!.e.name}</span>
                    <Tag c="t-y">{list.length} مقترح</Tag>
                    <Tag c={worst.code === "W" ? "t-o" : "t-r"}>أشدها: {worst.penalty}</Tag>
                    <span className="text-sm text-muted-foreground">{total ? `${total.toFixed(2)} ريال` : "بدون خصم مالي"}</span>
                    <span className="ms-auto flex gap-2" onClick={(e) => e.preventDefault()}>
                      <Button size="sm" disabled={!!busy} onClick={() => decideAll(list, true)}>
                        <Check />
                        اعتماد الكل
                      </Button>
                      <Button size="sm" variant="outline" disabled={!!busy} onClick={() => decideAll(list, false)}>
                        <X />
                        تجاهل الكل
                      </Button>
                    </span>
                  </summary>
                  <div className="pb-2 ps-6">
                    <Table heads={["اليوم", "المخالفة", "المرة", "الجزاء المقترح", "المبلغ", ""]}>
                      {list.map((x) => (
                        <tr key={x.key}>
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
                              <Button size="sm" variant="outline" disabled={busy === x.key} onClick={() => decide(x, false)}>
                                <X />
                                تجاهل
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </Table>
                  </div>
                </details>
              );
            })}
          </div>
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
