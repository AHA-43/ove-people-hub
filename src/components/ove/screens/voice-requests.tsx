/* eslint-disable @typescript-eslint/no-explicit-any -- tables from the employee-app SQL are not in the generated types */
import { useCallback, useEffect, useState } from "react";
import { Check, Eye, ShieldCheck, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/lib/store";
import { Card } from "../ui";
import { askNote } from "../note-dialog";
import { Table } from "./shared";

const t = (name: string) => (supabase.from as any)(name);
const bankOf = (iban: string) => ({ "10": "الأهلي", "20": "الرياض", "45": "الأول", "55": "ساب", "05": "الإنماء", "15": "البلاد", "60": "الجزيرة", "65": "سامبا", "80": "الراجحي", "30": "العربي", "76": "بنك الخليج الدولي", "36": "D360", "78": "STC Bank", "71": "الأول", "40": "الأهلي" }[iban.slice(4, 6)] || iban.slice(4, 6));

/** Objections to penalties. Accepting one cancels the penalty; the employee is told either way. */
export function ObjectionRequests() {
  const s = useStore();
  const [rows, setRows] = useState<any[] | null>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await t("penalty_objections").select("id,emp_id,body,created_at,penalty:penalties(offence,penalty,amount,d)").eq("status", "pending").order("created_at");
    setRows(error ? [] : data || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!rows || !rows.length) return null;
  const nameOf = (id: string) => s.emps.find((e: any) => e.id === id)?.name || id;
  async function decide(r: any, ok: boolean) {
    const note = await askNote({ title: ok ? "قبول الاعتراض (يُلغى الجزاء)" : "رفض الاعتراض", hint: "يصل الموظف إشعار بقرارك مع ملاحظتك.", approve: ok, ...(ok ? { confirm: "قبول وإلغاء الجزاء" } : {}) });
    if (note === null) return;
    setBusy(r.id);
    const { error } = await t("penalty_objections").update({ status: ok ? "accepted" : "rejected", decision_note: note.slice(0, 300) }).eq("id", r.id);
    setBusy("");
    if (error) return void toast.error("تعذّر حفظ القرار");
    toast.success(ok ? "قُبل الاعتراض وأُلغي الجزاء، ووصل الموظف إشعار." : "رُفض الاعتراض ووصل الموظف إشعار.");
    load();
  }
  return (
    <Card title={`اعتراضات على جزاءات · ${rows.length}`} warn className="mb-6">
      <Table cards="always" heads={["الموظف", "الجزاء", "اعتراضه", "التاريخ", ""]}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="font-semibold">{nameOf(r.emp_id)}</td>
            <td className="whitespace-normal text-sm">{r.penalty?.offence} · {r.penalty?.penalty}{r.penalty?.amount > 0 ? ` · ${r.penalty.amount} ر.س` : ""}<div className="text-xs text-muted-foreground">{r.penalty?.d}</div></td>
            <td className="max-w-64 whitespace-normal text-sm">{r.body}</td>
            <td className="whitespace-nowrap">{String(r.created_at).slice(0, 10)}</td>
            <td>
              <div className="flex gap-2">
                <Button size="sm" disabled={busy === r.id} onClick={() => decide(r, true)}><Check />قبول</Button>
                <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => decide(r, false)}><X />رفض</Button>
              </div>
            </td>
          </tr>
        ))}
      </Table>
    </Card>
  );
}

/** IBANs the employees typed themselves; approving writes it to the employee file (used by the bank file). */
export function IbanRequests() {
  const s = useStore();
  const [rows, setRows] = useState<any[] | null>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await t("iban_requests").select("id,emp_id,iban,created_at").eq("status", "pending").order("created_at");
    setRows(error ? [] : data || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!rows || !rows.length) return null;
  const emp = (id: string) => s.emps.find((e: any) => e.id === id);
  async function decide(r: any, ok: boolean) {
    const note = ok ? "" : await askNote({ title: "رفض الآيبان", hint: "اذكر السبب ليصحّحه الموظف.", approve: false });
    if (note === null) return;
    setBusy(r.id);
    const { error } = await (supabase.rpc as any)("hr_decide_iban", { p_id: r.id, p_ok: ok, p_note: note || "" });
    setBusy("");
    if (error) return void toast.error("تعذّر حفظ القرار");
    toast.success(ok ? "اعتُمد الآيبان وحُفظ في ملف الموظف." : "رُفض الآيبان ووصل الموظف إشعار.");
    load();
    if (ok) import("@/lib/store").then((m) => m.loadAll()).catch(() => {});
  }
  return (
    <Card title={`آيبانات بانتظار الاعتماد · ${rows.length}`} warn className="mb-6">
      <Table cards="always" heads={["الموظف", "الآيبان", "البنك", "الآيبان الحالي", ""]}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="font-semibold">{emp(r.emp_id)?.name || r.emp_id}</td>
            <td dir="ltr" className="whitespace-nowrap font-mono text-sm">{r.iban.replace(/(.{4})/g, "$1 ").trim()}</td>
            <td>{bankOf(r.iban)}</td>
            <td dir="ltr" className="whitespace-nowrap text-xs text-muted-foreground">{emp(r.emp_id)?.iban ? String(emp(r.emp_id).iban).replace(/(.{4})/g, "$1 ").trim() : "—"}</td>
            <td>
              <div className="flex gap-2">
                <Button size="sm" disabled={busy === r.id} onClick={() => decide(r, true)}><Check />اعتماد</Button>
                <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => decide(r, false)}><X />رفض</Button>
              </div>
            </td>
          </tr>
        ))}
      </Table>
      <p className="mt-2 text-xs text-muted-foreground">تأكد أن الحساب باسم الموظف قبل الاعتماد.</p>
    </Card>
  );
}

const TOPIC: Record<string, string> = { work: "العمل", schedule: "الجدول", pay: "الراتب", branch: "الفرع", other: "أخرى" };

/** Anonymous suggestions. Nothing here says who wrote them, by design. */
export function Suggestions() {
  const [rows, setRows] = useState<any[] | null>(null);
  const load = useCallback(async () => {
    const { data, error } = await t("suggestions").select("id,body,topic,d,is_read").order("d", { ascending: false }).order("id");
    setRows(error ? [] : data || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!rows || !rows.length) return null;
  async function mark(id: string) {
    const { error } = await t("suggestions").update({ is_read: true }).eq("id", id);
    if (error) return void toast.error("تعذّر الحفظ");
    load();
  }
  async function del(id: string) {
    if (!window.confirm("حذف هذا الاقتراح نهائيًا؟")) return;
    const { error } = await t("suggestions").delete().eq("id", id);
    if (error) return void toast.error("تعذّر الحذف");
    load();
  }
  return (
    <Card title={`اقتراحات الموظفين (مجهولة) · ${rows.filter((r) => !r.is_read).length} جديد`} className="mb-6">
      <div className="mb-3 flex items-start gap-2 rounded-xl bg-st-green-soft px-3 py-2 text-sm text-st-green">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        <span>هوية صاحب الاقتراح لا تظهر لك ولا تُحفظ في النظام: لا اسم ولا رقم جوال ولا ساعة إرسال، فقط التاريخ. لا تحاول تخمين الكاتب، فهذا يضيّع ثقة الموظفين في الصندوق.</span>
      </div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id} className={`rounded-xl border px-3 py-2 ${r.is_read ? "border-black/5 bg-muted/40" : "border-st-gold/40 bg-card shadow-soft"}`}>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="rounded-full bg-muted px-2 py-0.5 font-medium">{TOPIC[r.topic] || r.topic}</span>
              <span>{r.d}</span>
              <span className="ms-auto flex gap-1">
                {!r.is_read ? <Button size="sm" variant="ghost" onClick={() => mark(r.id)}><Eye />تمت القراءة</Button> : null}
                <Button size="icon" variant="ghost" aria-label="حذف" onClick={() => del(r.id)}><Trash2 /></Button>
              </span>
            </div>
            <p className="mt-1 whitespace-pre-wrap text-sm">{r.body}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const AV: Record<string, string> = { ok: "متاح", no: "لا يستطيع", am: "صباحاً فقط", pm: "مساءً فقط" };
const DN = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

/** Employees' schedule wishes for the week being edited (ws = week start date). */
export function AvailabilityPanel({ ws }: { ws: string }) {
  const s = useStore();
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    let live = true;
    t("availability_prefs").select("emp_id,days,note").eq("week_start", ws).then(({ data }: any) => { if (live) setRows(data || []); });
    return () => { live = false; };
  }, [ws]);
  const shown = rows.filter((r) => Object.values(r.days || {}).some((v) => v !== "ok") || r.note);
  if (!shown.length) return null;
  const nameOf = (id: string) => s.emps.find((e: any) => e.id === id)?.name || id;
  return (
    <Card>
      <div className="font-bold mb-2">رغبات الموظفين لهذا الأسبوع</div>
      <ul className="space-y-1 text-sm">
        {shown.map((r) => (
          <li key={r.emp_id}>
            <b>{nameOf(r.emp_id)}</b>:{" "}
            {Object.entries(r.days || {}).filter(([, v]) => v !== "ok").map(([k, v]) => `${DN[+k] ?? k} ← ${AV[v as string] ?? v}`).join(" · ") || "—"}
            {r.note ? <span className="text-muted-foreground"> — {r.note}</span> : null}
          </li>
        ))}
      </ul>
    </Card>
  );
}
