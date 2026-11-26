/* eslint-disable @typescript-eslint/no-explicit-any -- the shared HR store is untyped (engine port) */
import { useCallback, useEffect, useState } from "react";
import { askNote } from "../note-dialog";
import { Check, Clock, FileSignature, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { TODAY } from "@/lib/engine";
import { change, guardDates } from "@/lib/hr";
import { loadAll, useStore } from "@/lib/store";
import { Card, Modal, Tag } from "../ui";
import { MGR_COLS, MgrOpinion, type MgrFields } from "./mgr-opinion";
import { Table } from "./shared";

type Perm = { id: string; emp_id: string; d: string; kind: "late" | "early"; minutes: number; reason: string; created_at: string } & MgrFields;
type Letter = { id: string; emp_id: string; kind: "salary" | "employment"; addressee: string; lang: "ar" | "en"; created_at: string };
const t = (name: string) => (supabase.from as any)(name);
const num = (v: unknown) => (Number.isFinite(+(v as number)) ? +(v as number) : 0);
const money = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

/** Late-arrival / early-leave permissions from the app. Approving also marks the day's attendance as approved. */
export function PermissionRequests() {
  const s = useStore();
  const [rows, setRows] = useState<Perm[] | null>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await t("permission_requests")
      .select(`id,emp_id,d,kind,minutes,reason,created_at,${MGR_COLS}`)
      .eq("status", "pending")
      .order("d", { ascending: true });
    setRows(error ? [] : data || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  if (!rows || !rows.length) return null;
  const nameOf = (id: string) => s.emps.find((e: any) => e.id === id)?.name || id;

  async function decide(r: Perm, approve: boolean) {
    const note = await askNote({ title: approve ? "الموافقة على الاستئذان" : "رفض الاستئذان", approve });
    if (note === null) return;
    setBusy(r.id);
    try {
      if (approve) {
        if (!guardDates([r.d])) return;
        const ok = await change("اعتماد استئذان", `${nameOf(r.emp_id)} · ${r.d}`, () => {
          const k = `${r.emp_id}|${r.d}`;
          const rec = s.att[k] || { e: r.emp_id, d: r.d, p: [] };
          rec.appr = { ...(rec.appr || {}), [r.kind]: true };
          s.att[k] = rec;
        });
        if (!ok) return;
      }
      const { error } = await t("permission_requests").update({ status: approve ? "approved" : "rejected", decision_note: note.slice(0, 300) }).eq("id", r.id);
      if (error) throw error;
      toast.success(approve ? "اعتُمد الاستئذان وسُجّل على الحضور، ووصل الموظف إشعار." : "رُفض الطلب ووصل الموظف إشعار.");
      await load();
    } catch {
      toast.error("تعذّر حفظ القرار");
    } finally {
      setBusy("");
    }
  }

  return (
    <Card title={`طلبات استئذان من التطبيق · ${rows.length}`} warn className="mb-6">
      <Table cards="always" heads={["الموظف", "النوع", "اليوم", "المدة", "السبب", "رأي المدير", ""]}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="font-semibold">{nameOf(r.emp_id)}</td>
            <td>
              <Tag c={r.kind === "late" ? "t-y" : "t-o"}>{r.kind === "late" ? "تأخير" : "خروج مبكر"}</Tag>
            </td>
            <td className="whitespace-nowrap">{r.d}</td>
            <td className="whitespace-nowrap">{r.minutes} د</td>
            <td className="max-w-48 whitespace-normal text-sm">{r.reason}</td>
            <td>
              <MgrOpinion r={r} />
            </td>
            <td>
              <div className="flex gap-2">
                <Button size="sm" disabled={busy === r.id} onClick={() => decide(r, true)}>
                  <Check />
                  موافقة
                </Button>
                <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => decide(r, false)}>
                  <X />
                  رفض
                </Button>
              </div>
            </td>
          </tr>
        ))}
      </Table>
    </Card>
  );
}

function letterBody(e: any, l: Letter, company: string) {
  const gross = num(e.salary) + num(e.housing) + num(e.transport) + num(e.otherAllow);
  const to = l.addressee?.trim();
  if (l.lang === "en") {
    const sal =
      l.kind === "salary"
        ? ` with a total monthly salary of SAR ${money(gross)} (basic ${money(num(e.salary))}, housing ${money(num(e.housing))}, transport ${money(num(e.transport))}${num(e.otherAllow) ? `, other ${money(num(e.otherAllow))}` : ""})`
        : "";
    return `${to ? `To: ${to}\n\n` : "To whom it may concern,\n\n"}${company} (OVE Café) certifies that Mr. ${e.nameEn || e.name}, ${e.nat || ""} national, Iqama No. ${e.iqNo || "—"}, has been employed with us as ${e.position || "staff member"} since ${e.start || "—"} and is still in service${sal}.\n\nThis letter was issued at the employee's request, without any liability on the establishment.`;
  }
  const sal =
    l.kind === "salary"
      ? `، ويتقاضى راتباً شهرياً إجمالياً قدره ${money(gross)} ريال (الأساسي ${money(num(e.salary))}، بدل السكن ${money(num(e.housing))}، بدل النقل ${money(num(e.transport))}${num(e.otherAllow) ? `، بدلات أخرى ${money(num(e.otherAllow))}` : ""})`
      : "";
  return `${to ? `السادة / ${to}  المحترمين\n\n` : "إلى من يهمه الأمر\n\n"}تشهد ${company} (OVE Café) بأن السيد / ${e.name}، ${e.nat || ""} الجنسية، رقم الإقامة ${e.iqNo || "—"}، يعمل لدينا بوظيفة ${e.position || "موظف"} منذ تاريخ ${e.start || "—"} وما زال على رأس العمل${sal}.\n\nوقد أُعطي هذا الخطاب بناءً على طلبه دون أدنى مسؤولية على المؤسسة.`;
}

function letterHtml(title: string, body: string, lang: "ar" | "en", company: string) {
  const rtl = lang === "ar";
  const esc = (x: string) => x.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] as string);
  return `<div dir="${rtl ? "rtl" : "ltr"}" style="width:794px;min-height:1123px;box-sizing:border-box;background:#fff;font-family:'Thmanyah Sans','IBM Plex Sans Arabic',sans-serif;color:#18231a;position:relative">
  <div style="background:#20391f;color:#fff;padding:28px 56px;display:flex;align-items:center;justify-content:space-between">
    <img src="/brand/ove-logo.png" style="height:54px;border-radius:6px" />
    <div style="text-align:${rtl ? "left" : "right"};font-size:13px;opacity:.85">${esc(company)}<br/>OVE Café</div>
  </div>
  <div style="height:6px;background:#a9b78a"></div>
  <div style="padding:56px">
    <div style="display:flex;justify-content:space-between;font-size:14px;color:#687262;margin-bottom:36px"><span>${rtl ? "التاريخ" : "Date"}: ${TODAY}</span><span>${rtl ? "الرقم" : "Ref"}: OVE-${TODAY.replace(/-/g, "")}</span></div>
    <h1 style="text-align:center;font-size:28px;margin:0 0 36px;color:#20391f">${esc(title)}</h1>
    <div style="font-size:18px;line-height:2.1;white-space:pre-line">${esc(body)}</div>
    <div style="margin-top:72px;font-size:16px">${rtl ? "الإدارة" : "Management"}<br/><span style="display:inline-block;margin-top:56px;border-top:1px solid #18231a;width:220px;padding-top:6px;font-size:13px;color:#687262">${rtl ? "التوقيع والختم" : "Signature & stamp"}</span></div>
  </div>
  <div style="position:absolute;bottom:0;left:0;right:0;padding:18px 56px;border-top:1px solid #e4e0d2;font-size:12px;color:#687262;text-align:center">${esc(company)} · OVE Café</div>
</div>`;
}

async function htmlToPdfBlob(html: string): Promise<Blob> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-10000px;top:0;z-index:-1";
  host.innerHTML = html;
  document.body.appendChild(host);
  try {
    await document.fonts?.ready;
    await Promise.all(
      Array.from(host.querySelectorAll("img")).map((img) => (img.complete ? null : new Promise((r) => ((img.onload = r), (img.onerror = r))))),
    );
    const canvas = await html2canvas(host.firstElementChild as HTMLElement, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
    const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
    const pw = pdf.internal.pageSize.getWidth();
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, pw, (canvas.height * pw) / canvas.width);
    return pdf.output("blob");
  } finally {
    host.remove();
  }
}

/** Salary certificate / employment letter requests: HR edits the text, the PDF goes into the employee's documents. */
export function LetterRequests() {
  const s = useStore();
  const [rows, setRows] = useState<Letter[] | null>(null);
  const [draft, setDraft] = useState<{ l: Letter; title: string; body: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await t("letter_requests").select("id,emp_id,kind,addressee,lang,created_at").eq("status", "pending").order("created_at");
    setRows(error ? [] : data || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  if (!rows || !rows.length) return null;
  const company = s.cfg.company || "مؤسسة الرباعية المتميزة لتقديم المشروبات";
  const empOf = (id: string) => s.emps.find((e: any) => e.id === id);

  function open(l: Letter) {
    const e = empOf(l.emp_id) || { name: l.emp_id };
    const title = l.lang === "en" ? (l.kind === "salary" ? "Salary Certificate" : "Employment Certificate") : l.kind === "salary" ? "خطاب تعريف بالراتب" : "خطاب تعريف";
    setDraft({ l, title, body: letterBody(e, l, company) });
  }
  async function issue() {
    if (!draft) return;
    setBusy(true);
    try {
      const blob = await htmlToPdfBlob(letterHtml(draft.title, draft.body, draft.l.lang, company));
      const { data: u } = await supabase.auth.getUser();
      const path = `${u.user?.id}/${draft.l.emp_id}/letter-${Date.now()}.pdf`;
      const up = await supabase.storage.from("emp-docs").upload(path, blob, { contentType: "application/pdf" });
      if (up.error) throw up.error;
      const { data: doc, error } = await t("emp_documents")
        .insert({ emp_id: draft.l.emp_id, kind: "letter", path, file_name: `${draft.title}.pdf`, mime: "application/pdf", size: blob.size, status: "approved", source: "hr" })
        .select("id")
        .single();
      if (error) throw error;
      const r = await t("letter_requests").update({ status: "done", doc_id: doc.id }).eq("id", draft.l.id);
      if (r.error) throw r.error;
      toast.success("صدر الخطاب ووصل في مستندات الموظف مع إشعار.");
      setDraft(null);
      await load();
    } catch {
      toast.error("تعذّر إصدار الخطاب");
    } finally {
      setBusy(false);
    }
  }
  async function reject(l: Letter) {
    const note = await askNote({ title: "رفض طلب الخطاب", hint: "السبب يظهر للموظف.", approve: false });
    if (note === null) return;
    const { error } = await t("letter_requests").update({ status: "rejected", decision_note: note.slice(0, 300) }).eq("id", l.id);
    if (error) toast.error("تعذّر الحفظ");
    await load();
  }

  return (
    <Card title={`طلبات خطابات من التطبيق · ${rows.length}`} warn className="mb-6">
      <Table cards="always" heads={["الموظف", "النوع", "موجّه إلى", "اللغة", ""]}>
        {rows.map((l) => (
          <tr key={l.id}>
            <td className="font-semibold">{empOf(l.emp_id)?.name || l.emp_id}</td>
            <td>{l.kind === "salary" ? "تعريف بالراتب" : "تعريف بالعمل"}</td>
            <td>{l.addressee || "—"}</td>
            <td>{l.lang === "en" ? "English" : "العربية"}</td>
            <td>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => open(l)}>
                  <FileSignature />
                  تجهيز الخطاب
                </Button>
                <Button size="sm" variant="outline" onClick={() => reject(l)}>
                  <X />
                  رفض
                </Button>
              </div>
            </td>
          </tr>
        ))}
      </Table>
      <Modal title={draft?.title ?? ""} open={!!draft} onClose={() => setDraft(null)} wide>
        {draft && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">راجع النص وعدّله إن احتجت، ثم أصدره: يُحفظ PDF بترويسة OVE في مستندات الموظف ويوصله إشعار.</p>
            <Textarea dir={draft.l.lang === "en" ? "ltr" : "rtl"} rows={12} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} className="rounded-xl leading-8" />
            <Button className="w-full" disabled={busy} onClick={issue}>
              <Clock className={busy ? "animate-spin" : "hidden"} />
              {busy ? "جاري الإصدار…" : "إصدار الخطاب وإرساله للموظف"}
            </Button>
          </div>
        )}
      </Modal>
    </Card>
  );
}

type PunchReq = { id: string; emp_id: string; d: string; t: string; kind: "in" | "out" | "break_start" | "break_end"; reason: string; created_at: string };
const PR_KIND: Record<PunchReq["kind"], string> = { in: "دخول", out: "خروج", break_start: "بداية استراحة", break_end: "نهاية استراحة" };

/** "I forgot to punch" requests from the app. Approving adds the punch to attendance (and the app's punch list). */
export function PunchRequests() {
  const s = useStore();
  const [rows, setRows] = useState<PunchReq[] | null>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await t("punch_requests").select("id,emp_id,d,t,kind,reason,created_at").eq("status", "pending").order("d", { ascending: true });
    setRows(error ? [] : data || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  if (!rows || !rows.length) return null;
  const nameOf = (id: string) => s.emps.find((e: any) => e.id === id)?.name || id;

  async function decide(r: PunchReq, approve: boolean) {
    const note = await askNote({ title: approve ? "اعتماد البصمة اليدوية" : "رفض البصمة اليدوية", approve });
    if (note === null) return;
    setBusy(r.id);
    try {
      const { error } = await (supabase.rpc as any)("hr_decide_punch_request", { p_id: r.id, p_ok: approve, p_note: note.slice(0, 300) });
      if (error) throw error;
      // The punch was written on the server: reload so a later save of that day keeps it.
      if (approve) await loadAll().catch(() => {});
      toast.success(approve ? "اعتُمدت البصمة وأُضيفت للحضور، ووصل الموظف إشعار." : "رُفض الطلب ووصل الموظف إشعار.");
      await load();
    } catch {
      toast.error("تعذّر حفظ القرار");
    } finally {
      setBusy("");
    }
  }

  return (
    <Card title={`طلبات بصمة يدوية · ${rows.length}`} warn className="mb-6">
      <Table cards="always" heads={["الموظف", "النوع", "اليوم", "الوقت", "السبب", ""]}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="font-semibold">{nameOf(r.emp_id)}</td>
            <td>
              <Tag c={r.kind === "in" ? "t-g" : r.kind === "out" ? "t-o" : "t-y"}>{PR_KIND[r.kind]}</Tag>
            </td>
            <td className="whitespace-nowrap">{r.d}</td>
            <td className="whitespace-nowrap" dir="ltr">{r.t}</td>
            <td className="max-w-56 whitespace-normal text-sm">{r.reason}</td>
            <td>
              <div className="flex gap-2">
                <Button size="sm" disabled={busy === r.id} onClick={() => decide(r, true)}>
                  <Check />
                  اعتماد
                </Button>
                <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => decide(r, false)}>
                  <X />
                  رفض
                </Button>
              </div>
            </td>
          </tr>
        ))}
      </Table>
    </Card>
  );
}

type OtherReq = { id: string; emp_id: string; title: string; details: string; created_at: string };

/** "Other" requests from the app (anything without a form of its own). Approve or reject, with a note the employee sees. */
export function OtherRequests() {
  const s = useStore();
  const [rows, setRows] = useState<OtherReq[] | null>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await t("other_requests").select("id,emp_id,title,details,created_at").eq("status", "pending").order("created_at", { ascending: true });
    setRows(error ? [] : data || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  if (!rows || !rows.length) return null;
  const nameOf = (id: string) => s.emps.find((e: any) => e.id === id)?.name || id;

  async function decide(r: OtherReq, approve: boolean) {
    const note = await askNote({ title: approve ? "الموافقة على الطلب" : "رفض الطلب أو الرد عليه", hint: "تصل ملاحظتك للموظف مع الإشعار.", approve });
    if (note === null) return; // cancelled
    setBusy(r.id);
    try {
      const { error } = await (supabase.rpc as any)("hr_decide_other_request", { p_id: r.id, p_ok: approve, p_note: note.slice(0, 300) });
      if (error) throw error;
      toast.success(approve ? "تمت الموافقة، ووصل الموظف إشعار." : "تم الرد، ووصل الموظف إشعار.");
      await load();
    } catch {
      toast.error("تعذّر حفظ القرار");
    } finally {
      setBusy("");
    }
  }

  return (
    <Card title={`طلبات أخرى · ${rows.length}`} warn className="mb-6">
      <Table cards="always" heads={["الموظف", "الطلب", "التفاصيل", "التاريخ", ""]}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="font-semibold">{nameOf(r.emp_id)}</td>
            <td className="font-medium">{r.title}</td>
            <td className="whitespace-normal text-sm">{r.details || "—"}</td>
            <td className="whitespace-nowrap">{String(r.created_at).slice(0, 10)}</td>
            <td>
              <div className="flex gap-2">
                <Button size="sm" disabled={busy === r.id} onClick={() => decide(r, true)}>
                  <Check />
                  موافقة
                </Button>
                <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => decide(r, false)}>
                  <X />
                  رفض
                </Button>
              </div>
            </td>
          </tr>
        ))}
      </Table>
    </Card>
  );
}
