/* eslint-disable @typescript-eslint/no-explicit-any -- the shared HR store is untyped (engine port) */
import { useState } from "react";
import { askNote } from "../note-dialog";
import { Check, Printer, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Suggestion } from "@/lib/penalties";
import { useStore } from "@/lib/store";
import { Card, Tag } from "../ui";
import { Exports, Table } from "./shared";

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
          <div className="mb-3 flex justify-end">
            <Exports
              name={`ove-penalties-${month}`}
              rows={[
                ["الموظف", "اليوم", "البند", "المخالفة", "الجزاء", "المبلغ (ر.س)"],
                ...approved.map((p) => [
                  nameOf(p.emp_id),
                  p.d,
                  p.item || "—",
                  p.offence,
                  p.penalty,
                  (+p.amount).toFixed(2),
                ]),
              ]}
            />
          </div>
          <Table heads={["الموظف", "اليوم", "المخالفة", "الجزاء", "المبلغ", "نموذج"]}>
            {approved.map((p) => (
              <tr key={p.id}>
                <td>{nameOf(p.emp_id)}</td>
                <td className="whitespace-nowrap">{p.d}</td>
                <td className="text-sm">{p.offence}</td>
                <td>{p.penalty}</td>
                <td>{(+p.amount).toFixed(2)}</td>
                <td>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => printWarning(p, s.emps.find((e: any) => e.id === p.emp_id))}
                  >
                    <Printer />
                    طباعة PDF
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      ) : null}
    </>
  );
}

function printWarning(p: PenaltyRow, emp?: any) {
  const win = window.open("", "_blank", "width=820,height=920");
  if (!win) {
    toast.error("اسمح بالنوافذ المنبثقة لطباعة نموذج الإنذار.");
    return;
  }
  const name = emp?.name || p.emp_id;
  const branch = emp?.branch || "—";
  const esc = (v: unknown) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] || c);
  win.document.write(`<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>إشعار مخالفة — ${esc(name)}</title>
<style>
  body{font-family:Arial,"Segoe UI",sans-serif;direction:rtl;margin:0;padding:28px;color:#1F2A1E;background:#fff}
  .hdr{background:#2B4729;color:#F5F3EC;padding:20px 24px;border-radius:10px 10px 0 0;display:flex;justify-content:space-between;align-items:center}
  .brand{text-align:center;line-height:1}
  .brand .w{font-size:30px;letter-spacing:6px;font-weight:300;padding-left:6px}
  .brand .bar{height:4px;width:72px;background:#7A8A65;margin:4px auto 0}
  .dots{display:flex;gap:5px;justify-content:center;margin-top:5px}
  .dots span{width:6px;height:6px;border-radius:50%;background:#7A8A65;display:inline-block}
  .accent{height:4px;background:#7A8A65;margin-bottom:18px}
  .sub{font-size:12px;color:#5C695A;text-align:center;margin-bottom:18px}
  h2{font-size:14px;color:#2B4729;border-bottom:1.5px solid #2B4729;padding-bottom:4px;margin:18px 0 10px}
  table{width:100%;border-collapse:collapse;font-size:13px}
  td{border:1px solid #DEDAD0;padding:9px 12px}
  td.lbl{background:#F5F3EC;font-weight:700;width:28%;color:#2B4729}
  .sig{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:28px}
  .box{background:#F5F3EC;border:1px solid #DEDAD0;border-radius:8px;padding:14px}
  .ftr{margin-top:28px;border-top:1px solid #DEDAD0;padding-top:8px;font-size:11px;color:#5C695A;display:flex;justify-content:space-between}
  @media print{body{padding:10mm}}
</style></head><body>
  <div class="hdr">
    <div><h1 style="margin:0;font-size:22px;">إنذار كتابي / إشعار جزاء</h1><div style="font-size:12px;color:#DCE2D4;margin-top:4px;">التاريخ: ${esc(p.d)} · البند: ${esc(p.item || "—")}</div></div>
    <div class="brand"><div class="w">ove</div><div class="bar"></div><div class="dots"><span></span><span></span><span></span></div></div>
  </div>
  <div class="accent"></div>
  <div class="sub">مؤسسة الرباعية المتميزة لتقديم المشروبات · مقهى أوڤي (Ove Café)</div>
  <h2>01 بيانات الموظف</h2>
  <table><tr><td class="lbl">اسم الموظف</td><td><strong>${esc(name)}</strong></td><td class="lbl">الفرع</td><td>${esc(branch)}</td></tr></table>
  <h2>02 تفاصيل المخالفة والجزاء</h2>
  <table>
    <tr><td class="lbl">تاريخ المخالفة</td><td>${esc(p.d)}</td><td class="lbl">البند في اللائحة</td><td>${esc(p.item || "—")}</td></tr>
    <tr><td class="lbl">وصف الواقعة</td><td colspan="3">${esc(p.offence)}</td></tr>
    <tr><td class="lbl">الجزاء المقرر</td><td><strong>${esc(p.penalty)}</strong></td><td class="lbl">مبلغ الحسم</td><td><strong>${(+p.amount).toFixed(2)} ر.س</strong></td></tr>
  </table>
  <p style="font-size:12px;color:#5C695A;background:#EAF0E6;padding:10px 14px;border-right:4px solid #2B4729;margin-top:14px;">
    يُنبَّه الموظف إلى أن تكرار المخالفة يعرّضه للجزاءات التصاعدية وفق لائحة الجزاءات التأديبية المعتمدة، وللموظف حق التظلم خلال (30) يوماً من تاريخ إبلاغه وفق المادة (66) من نظام العمل.
  </p>
  <div class="sig">
    <div class="box"><strong>توقيع الموظف</strong><br><br>الاسم: ${esc(name)}<br><br>التوقيع: ______________________<br><br>التاريخ: ____ / ____ / ______</div>
    <div class="box"><strong>إدارة الموارد البشرية</strong><br><br>الاسم: ______________________<br><br>التوقيع: ______________________<br><br>التاريخ: ____ / ____ / ______</div>
  </div>
  <div class="ftr"><span>مقهى أوڤي — سري وللاستخدام الداخلي</span><span>Ove Café — Internal & Confidential</span></div>
  <script>window.onload=()=>setTimeout(()=>window.print(),250);</script>
</body></html>`);
  win.document.close();
}

