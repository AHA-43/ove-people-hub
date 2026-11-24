/* eslint-disable @typescript-eslint/no-explicit-any -- untyped table from the employee-app SQL (029) */
import { useCallback, useEffect, useState } from "react";
import { FilePen } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/lib/store";
import { TEMPLATES, fill } from "@/lib/contract-templates";
import { downloadSchedulePdf, isTestEmployee } from "@/lib/schedule-pdf";
import { F, Inp, Modal, Sel, Tag } from "../ui";
import { Table } from "./shared";

type C = { id: string; emp_id: string; title: string; body: string; status: "pending" | "signed" | "void"; created_at: string; signed_at: string | null; signed_name: string | null; signed_device: string | null; body_hash: string };
const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("ar-SA", { calendar: "gregory", timeZone: "Asia/Riyadh" }) : "");

/** Electronic contracts: send a text to employees, they read and sign in the app, and the signed copy is kept with its audit trail. */
export function ESign() {
  const s = useStore();
  const [rows, setRows] = useState<C[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [open, setOpen] = useState(false);
  const [tpl, setTpl] = useState(TEMPLATES[0]!.id);
  const [title, setTitle] = useState(TEMPLATES[0]!.title);
  const [body, setBody] = useState(TEMPLATES[0]!.body);
  const [targets, setTargets] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await (supabase.from as any)("emp_contracts").select("*").order("created_at", { ascending: false }).limit(300);
    if (error) setMissing(true);
    else setRows(data || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const emps = (s.emps as any[]).filter((e) => e.status !== "inactive" && !isTestEmployee(e.name));
  const nameOf = (id: string) => (s.emps as any[]).find((e) => e.id === id)?.name || id;
  const pick = (id: string) => {
    const t = TEMPLATES.find((x) => x.id === id)!;
    setTpl(id);
    setTitle(t.title);
    setBody(t.body);
  };

  async function send() {
    if (!title.trim() || body.trim().length < 20 || !targets.length) return void toast.error("اختر موظفاً واحداً على الأقل واكتب العنوان والنص.");
    setBusy(true);
    let ok = 0;
    for (const id of targets) {
      const e = emps.find((x) => x.id === id);
      const { error } = await (supabase.rpc as any)("hr_send_contract", { p_emp: id, p_title: title.trim(), p_body: fill(body, e, s.cfg.company) });
      if (!error) ok++;
    }
    setBusy(false);
    toast[ok === targets.length ? "success" : "error"](`أُرسل لـ ${ok} من ${targets.length}. وصلهم إشعار للتوقيع.`);
    setOpen(false);
    setTargets([]);
    load();
  }
  async function voidIt(id: string) {
    const { error } = await (supabase.rpc as any)("hr_void_contract", { p_id: id });
    if (error) toast.error("تعذّر الإلغاء");
    else load();
  }
  async function pdf(c: C) {
    const html = `<div dir="rtl" style="font-family:inherit;padding:28px;line-height:1.9">
      <h2 style="margin:0 0 4px">${esc(c.title)}</h2><div style="color:#666;margin-bottom:16px">${esc(s.cfg.company || "OVE")} · ${esc(nameOf(c.emp_id))}</div>
      <div style="white-space:pre-wrap">${esc(c.body)}</div>
      <hr style="margin:24px 0"/><div><b>التوقيع الإلكتروني:</b> ${esc(c.signed_name || "")}</div>
      <div>التاريخ: ${esc(day(c.signed_at))}</div><div style="font-size:11px;color:#777;margin-top:8px">الجهاز: ${esc(c.signed_device || "")}<br/>بصمة النص: ${esc(c.body_hash)}</div></div>`;
    try {
      await downloadSchedulePdf(html, `contract-${c.emp_id}-${c.id.slice(0, 6)}.pdf`, "portrait");
    } catch {
      toast.error("تعذّر إنشاء ملف PDF");
    }
  }

  if (missing) return null;
  const pending = (rows || []).filter((r) => r.status === "pending").length;
  return (
    <section className="mt-10">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="font-semibold text-primary">العقود والتعهدات الإلكترونية</h2>
        {pending ? <Tag c="t-y">{pending} بانتظار التوقيع</Tag> : null}
        <Button className="ms-auto" onClick={() => setOpen(true)}>
          <FilePen />
          إرسال للتوقيع
        </Button>
      </div>
      <Table heads={["الموظف", "العنوان", "الحالة", "التاريخ", ""]} empty={!rows?.length}>
        {(rows || []).map((c) => (
          <tr key={c.id}>
            <td className="font-medium">{nameOf(c.emp_id)}</td>
            <td>{c.title}</td>
            <td>{c.status === "signed" ? <Tag c="t-g">موقّع</Tag> : c.status === "void" ? <Tag c="t-r">ملغي</Tag> : <Tag c="t-y">بانتظار التوقيع</Tag>}</td>
            <td className="whitespace-nowrap">{day(c.signed_at || c.created_at)}</td>
            <td className="whitespace-nowrap">
              {c.status === "signed" ? (
                <Button size="sm" variant="outline" onClick={() => pdf(c)}>
                  PDF
                </Button>
              ) : c.status === "pending" ? (
                <Button size="sm" variant="ghost" onClick={() => voidIt(c.id)}>
                  إلغاء
                </Button>
              ) : null}
            </td>
          </tr>
        ))}
      </Table>
      <p className="mt-3 text-xs text-muted-foreground">
        هذا إقرار داخلي موثّق (الاسم والتاريخ والجهاز وبصمة النص)، ولا يغني عن العقد الرسمي في منصة قوى. راجع صياغة النصوص مع مستشار قانوني.
      </p>
      <Modal title="إرسال للتوقيع" open={open} onClose={() => setOpen(false)} wide>
        <div className="space-y-4">
          <F label="النموذج">
            <Sel value={tpl} onChange={(e) => pick(e.target.value)} options={TEMPLATES.map((t) => [t.id, t.label] as [string, string])} />
          </F>
          <F label="العنوان">
            <Inp value={title} onChange={(e) => setTitle(e.target.value)} />
          </F>
          <F label="النص (المتغيرات {name} {position} {company} {salary} {start} {end} تُعبّأ لكل موظف)">
            <textarea className="min-h-48 w-full rounded-xl border bg-background p-3 text-sm" value={body} onChange={(e) => setBody(e.target.value)} />
          </F>
          <F label={`الموظفون (${targets.length})`}>
            <div className="max-h-44 overflow-y-auto rounded-xl border p-2 text-sm">
              <label className="mb-1 flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={targets.length === emps.length} onChange={(e) => setTargets(e.target.checked ? emps.map((x) => x.id) : [])} />
                الكل
              </label>
              {emps.map((e) => (
                <label key={e.id} className="flex items-center gap-2 py-0.5">
                  <input type="checkbox" checked={targets.includes(e.id)} onChange={(ev) => setTargets(ev.target.checked ? [...targets, e.id] : targets.filter((x) => x !== e.id))} />
                  {e.name}
                </label>
              ))}
            </div>
          </F>
          <Button className="w-full" disabled={busy} onClick={send}>
            {busy ? "جاري الإرسال…" : "إرسال"}
          </Button>
        </div>
      </Modal>
    </section>
  );
}
