/* eslint-disable @typescript-eslint/no-explicit-any -- the shared HR store is untyped (engine port) */
import { useCallback, useEffect, useState } from "react";
import { askNote } from "../note-dialog";
import { Check, Eye, FileText, FolderOpen, ImageIcon, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { change } from "@/lib/hr";
import { useStore } from "@/lib/store";
import { F, Grid, Inp, Modal, Note, Sel, Tag } from "../ui";
import { cn } from "@/lib/utils";

export type Doc = {
  id: string;
  emp_id: string;
  kind: "iqama" | "passport" | "contract" | "health" | "other";
  path: string;
  file_name: string;
  mime: string;
  size: number;
  doc_no: string;
  expires_on: string;
  status: "approved" | "pending" | "rejected";
  source: "hr" | "employee";
  note: string;
  created_at: string;
};
export const KIND_LABEL: Record<Doc["kind"], string> = {
  health: "الشهادة الصحية",
  iqama: "الإقامة",
  passport: "جواز السفر",
  contract: "العقد",
  other: "مستند آخر",
};
const BUCKET = "emp-docs";
const docs = () => (supabase.from as any)("emp_documents");
const STATUS: Record<Doc["status"], [string, string]> = {
  approved: ["معتمد", "t-g"],
  pending: ["بانتظار المراجعة", "t-o"],
  rejected: ["مرفوض", "t-r"],
};

/** Opens the file in a new tab (the tab is opened inside the click, the signed URL is filled in after). */
export function viewDoc(path: string) {
  const win = window.open("", "_blank");
  supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, 600)
    .then(({ data, error }) => {
      if (error || !data) {
        win?.close();
        toast.error("تعذّر فتح الملف");
      } else if (win) win.location.href = data.signedUrl;
      else window.open(data.signedUrl, "_blank", "noopener");
    });
}

/** Writes an approved document's number / expiry into the employee record (health → hc*, iqama → iq*, passport). */
async function syncEmployee(d: Pick<Doc, "emp_id" | "kind" | "doc_no" | "expires_on">, s: any) {
  if (!["health", "iqama", "passport"].includes(d.kind) || (!d.doc_no && !d.expires_on)) return true;
  const e = s.emps.find((x: any) => x.id === d.emp_id);
  if (!e) return true;
  return change("تحديث وثيقة", `${e.name} · ${KIND_LABEL[d.kind]}`, () => {
    if (d.kind === "health") {
      if (d.doc_no) e.hcNo = d.doc_no;
      if (d.expires_on) e.hcEnd = d.expires_on;
    } else if (d.kind === "iqama") {
      if (d.doc_no) e.iqNo = d.doc_no;
      if (d.expires_on) e.iqEnd = d.expires_on;
    } else if (d.kind === "passport" && d.doc_no) e.passport = d.doc_no;
  });
}

async function decide(d: Doc, approve: boolean, s: any, note = "") {
  const { error } = await docs()
    .update({ status: approve ? "approved" : "rejected", note, decided_at: new Date().toISOString() })
    .eq("id", d.id);
  if (error) throw error;
  if (approve) await syncEmployee(d, s);
}

function Thumb({ d }: { d: Doc }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!d.mime.startsWith("image/")) return;
    supabase.storage
      .from(BUCKET)
      .createSignedUrl(d.path, 600)
      .then(({ data }) => setUrl(data?.signedUrl ?? null));
  }, [d.path, d.mime]);
  return (
    <button type="button" onClick={() => viewDoc(d.path)} className="group relative size-16 shrink-0 overflow-hidden rounded-xl border bg-muted" title="عرض">
      {url ? <img src={url} alt="" className="size-full object-cover transition group-hover:scale-105" /> : (
        <span className="flex size-full items-center justify-center text-muted-foreground">{d.mime === "application/pdf" ? <FileText /> : <ImageIcon />}</span>
      )}
    </button>
  );
}

/** Employee uploads waiting for HR (e.g. a renewed health certificate). Hidden when there are none. */
export function PendingDocs() {
  const s = useStore();
  const [rows, setRows] = useState<Doc[] | null>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await docs().select("*").eq("status", "pending").order("created_at", { ascending: true });
    setRows(error ? [] : data || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  if (!rows || !rows.length) return null;
  const nameOf = (id: string) => s.emps.find((e: any) => e.id === id)?.name || id;
  return (
    <section className="card-soft mb-6 border-warn bg-warn-soft">
      <h3 className="mb-3 flex items-center gap-2 font-bold text-primary">
        <FolderOpen className="size-5" />
        مستندات من تطبيق الموظفين · {rows.length}
      </h3>
      <div className="space-y-2">
        {rows.map((d) => (
          <div key={d.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-card p-3 shadow-soft">
            <Thumb d={d} />
            <div className="min-w-40 flex-1">
              <div className="font-semibold">{nameOf(d.emp_id)}</div>
              <div className="text-sm">{KIND_LABEL[d.kind]}{d.doc_no ? ` · رقم ${d.doc_no}` : ""}</div>
              {d.expires_on ? <div className="text-xs text-muted-foreground">ينتهي {d.expires_on}</div> : null}
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={busy === d.id}
                onClick={async () => {
                  setBusy(d.id);
                  try {
                    await decide(d, true, s);
                    toast.success("اعتُمد المستند وحُدّثت بيانات الموظف ووصله إشعار.");
                    await load();
                  } catch {
                    toast.error("تعذّر الاعتماد");
                  } finally {
                    setBusy("");
                  }
                }}
              >
                <Check />
                اعتماد
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy === d.id}
                onClick={async () => {
                  const note = await askNote({ title: "رفض المستند", hint: "السبب يظهر للموظف.", approve: false });
                  if (note === null) return;
                  setBusy(d.id);
                  try {
                    await decide(d, false, s, note.slice(0, 300));
                    toast.success("رُفض المستند ووصل الموظف إشعار.");
                    await load();
                  } catch {
                    toast.error("تعذّر الرفض");
                  } finally {
                    setBusy("");
                  }
                }}
              >
                <X />
                رفض
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Row action on the employees table: the employee's documents archive (view, upload, delete). */
export function EmployeeDocs({ e }: { e: any }) {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Doc[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ kind: "iqama" as Doc["kind"], doc_no: "", expires_on: "", sync: true });
  const [file, setFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await docs().select("*").eq("emp_id", e.id).order("created_at", { ascending: false });
    setRows(error ? [] : data || []);
  }, [e.id]);
  useEffect(() => {
    if (open) load();
  }, [open, load]);

  async function upload(ev: React.FormEvent) {
    ev.preventDefault();
    if (!file) {
      toast.error("اختر الملف أولاً");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("الملف أكبر من 10 ميجا");
      return;
    }
    setBusy(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      const ext = file.type === "application/pdf" ? "pdf" : (file.name.split(".").pop() || "jpg").toLowerCase().slice(0, 5);
      const path = `${u.user?.id}/${e.id}/${form.kind}-${Date.now()}.${ext}`;
      const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || "application/octet-stream" });
      if (up.error) throw up.error;
      const { error } = await docs().insert({
        emp_id: e.id,
        kind: form.kind,
        path,
        file_name: file.name.slice(0, 200),
        mime: file.type,
        size: file.size,
        doc_no: form.doc_no.trim(),
        expires_on: form.expires_on,
        status: "approved",
        source: "hr",
      });
      if (error) throw error;
      if (form.sync) await syncEmployee({ emp_id: e.id, kind: form.kind, doc_no: form.doc_no.trim(), expires_on: form.expires_on }, s);
      toast.success("حُفظ المستند");
      setFile(null);
      setForm({ ...form, doc_no: "", expires_on: "" });
      await load();
    } catch (err: any) {
      toast.error(/mime|type/i.test(err?.message) ? "نوع الملف غير مدعوم (صورة أو PDF)" : "تعذّر رفع الملف");
    } finally {
      setBusy(false);
    }
  }

  async function remove(d: Doc) {
    if (!window.confirm(`حذف «${KIND_LABEL[d.kind]}» نهائياً؟`)) return;
    await supabase.storage.from(BUCKET).remove([d.path]);
    const { error } = await docs().delete().eq("id", d.id);
    if (error) toast.error("تعذّر الحذف");
    await load();
  }

  return (
    <>
      <Button type="button" size="icon" variant="ghost" title="المستندات" aria-label="مستندات الموظف" onClick={() => setOpen(true)}>
        <FolderOpen />
      </Button>
      <Modal title={`مستندات ${e.name}`} open={open} onClose={() => setOpen(false)} wide>
        <form onSubmit={upload} className="mb-5 space-y-3 rounded-2xl border border-dashed border-sage/60 bg-accent/20 p-4">
          <Grid>
            <F label="النوع">
              <Sel value={form.kind} onChange={(x) => setForm({ ...form, kind: x.target.value as Doc["kind"] })} options={Object.entries(KIND_LABEL) as [string, string][]} />
            </F>
            <F label="الملف (صورة أو PDF، حتى 10 ميجا)">
              <input type="file" accept="image/*,application/pdf" className="field pt-2" onChange={(x) => setFile(x.target.files?.[0] ?? null)} />
            </F>
            <F label="رقم المستند">
              <Inp value={form.doc_no} onChange={(x) => setForm({ ...form, doc_no: x.target.value })} />
            </F>
            <F label="تاريخ الانتهاء">
              <Inp type="date" value={form.expires_on} onChange={(x) => setForm({ ...form, expires_on: x.target.value })} />
            </F>
          </Grid>
          {["health", "iqama", "passport"].includes(form.kind) ? (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.sync} onChange={(x) => setForm({ ...form, sync: x.target.checked })} />
              حدّث رقم وتاريخ انتهاء {KIND_LABEL[form.kind]} في بيانات الموظف
            </label>
          ) : null}
          <Button type="submit" disabled={busy}>
            <Upload />
            {busy ? "جاري الرفع…" : "رفع المستند"}
          </Button>
        </form>
        {!rows ? (
          <p className="py-6 text-center text-sm text-muted-foreground">جاري التحميل…</p>
        ) : !rows.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground">لا توجد مستندات محفوظة لهذا الموظف بعد.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {rows.map((d) => (
              <div key={d.id} className={cn("flex items-center gap-3 rounded-2xl border bg-card p-3", d.status === "pending" && "border-warn")}>
                <Thumb d={d} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{KIND_LABEL[d.kind]}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {d.doc_no ? `رقم ${d.doc_no} · ` : ""}
                    {d.expires_on ? `ينتهي ${d.expires_on}` : d.file_name}
                  </div>
                  <div className="mt-1 flex items-center gap-1">
                    <Tag c={STATUS[d.status][1]}>{STATUS[d.status][0]}</Tag>
                    <span className="text-[11px] text-muted-foreground">{d.source === "employee" ? "من الموظف" : "من الإدارة"}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <Button size="icon" variant="ghost" title="عرض" aria-label="عرض" onClick={() => viewDoc(d.path)}>
                    <Eye />
                  </Button>
                  <Button size="icon" variant="ghost" title="حذف" aria-label="حذف" onClick={() => remove(d)}>
                    <Trash2 />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
        <Note>المستندات محفوظة في مساحة خاصة: يشوفها المالك والموظف نفسه فقط.</Note>
      </Modal>
    </>
  );
}
