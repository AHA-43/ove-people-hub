/* eslint-disable @typescript-eslint/no-explicit-any -- the shared HR store and the documents table are untyped */
import { useRef, useState } from "react";
import { UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { guessEmployee, guessKind, type DocKind } from "@/lib/doc-match";
import { useStore } from "@/lib/store";
import { Modal, Tag } from "../ui";
import { KIND_LABEL } from "./docs-archive";
import { cn } from "@/lib/utils";

const BUCKET = "emp-docs";
const MAX = 10 * 1024 * 1024;
/** Some phones / browsers give a picked file an empty type: fall back to its extension. */
const mimeOf = (f: File) => {
  if (f.type) return f.type;
  const x = (f.name.split(".").pop() || "").toLowerCase();
  return x === "pdf" ? "application/pdf" : x === "png" ? "image/png" : x === "webp" ? "image/webp" : x === "heic" ? "image/heic" : /^(jpe?g)$/.test(x) ? "image/jpeg" : "";
};
type Row = { id: number; file: File; emp: string; kind: DocKind; state: "ready" | "busy" | "done" | "error"; err?: string | undefined };

/** Drop many files at once (contracts, iqamas, certificates…). Each file is matched to an employee and a type from its name;
 *  you review the list, then everything is saved to the employees' files and appears in their app (Documents). */
export function DocsBulk() {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const next = useRef(1);
  const emps = (s.emps as any[]).filter((e) => e.status !== "inactive");

  function add(files: FileList | File[]) {
    const list = Array.from(files);
    const ok: Row[] = [];
    let skipped = 0;
    for (const f of list) {
      const m = mimeOf(f);
      const typeOk = m === "application/pdf" || m.startsWith("image/");
      if (!typeOk || f.size > MAX) {
        skipped++;
        continue;
      }
      ok.push({ id: next.current++, file: f, emp: guessEmployee(f.name, emps) || "", kind: guessKind(f.name), state: "ready" });
    }
    if (skipped) toast.warning(`${skipped} ملف تجاهلته (يقبل صورة أو PDF حتى 10 ميجا).`);
    setRows((r) => [...r, ...ok]);
  }
  const set = (id: number, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  async function uploadAll() {
    const todo = rows.filter((r) => r.emp && r.state !== "done");
    if (!todo.length) return void toast.error("اختر الموظف لكل ملف أولاً.");
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    let okN = 0;
    for (const r of todo) {
      set(r.id, { state: "busy", err: undefined });
      try {
        const mime = mimeOf(r.file);
        const ext = mime === "application/pdf" ? "pdf" : (r.file.name.split(".").pop() || "jpg").toLowerCase().slice(0, 5);
        const path = `${u.user?.id}/${r.emp}/${r.kind}-${Date.now()}-${r.id}.${ext}`;
        const up = await supabase.storage.from(BUCKET).upload(path, r.file, { contentType: mime || "application/octet-stream" });
        if (up.error) throw up.error;
        const { error } = await (supabase.from as any)("emp_documents").insert({
          emp_id: r.emp,
          kind: r.kind,
          path,
          file_name: r.file.name.slice(0, 200),
          mime,
          size: r.file.size,
          status: "approved",
          source: "hr",
        });
        if (error) {
          await supabase.storage.from(BUCKET).remove([path]);
          throw error;
        }
        set(r.id, { state: "done" });
        okN++;
      } catch (e: any) {
        set(r.id, { state: "error", err: /mime|type/i.test(e?.message) ? "نوع غير مدعوم" : "تعذّر الرفع" });
      }
    }
    setBusy(false);
    toast[okN === todo.length ? "success" : "warning"](`تم رفع ${okN} من ${todo.length} ملف.`);
  }

  const ready = rows.filter((r) => r.emp && r.state !== "done").length;
  const missing = rows.filter((r) => !r.emp && r.state !== "done").length;
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <UploadCloud />
        رفع مستندات جماعي
      </Button>
      <Modal title="رفع مستندات الموظفين دفعة وحدة" open={open} onClose={() => !busy && setOpen(false)} wide>
        <div className="space-y-4">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              add(e.dataTransfer.files);
            }}
            className={cn("flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed p-6 text-center transition", drag ? "border-primary bg-accent/40" : "border-sage/60 bg-accent/20")}
          >
            <UploadCloud className="size-7 text-primary" />
            <span className="font-semibold text-primary">اسحب الملفات هنا أو اضغط للاختيار</span>
            <span className="text-xs text-muted-foreground">عقود، إقامات، جوازات، شهادات صحية. صورة أو PDF حتى 10 ميجا للملف. اكتب اسم الموظف ونوع المستند في اسم الملف عشان يتعرف عليه تلقائياً (مثل: «عقد سيام.pdf»).</span>
            <input type="file" multiple accept="image/*,application/pdf" className="hidden" onChange={(e) => e.target.files && add(e.target.files)} />
          </label>
          {rows.length ? (
            <>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Tag c="t-g">{ready} جاهز</Tag>
                {missing ? <Tag c="t-o">{missing} بدون موظف (اختره من القائمة)</Tag> : null}
              </div>
              <div className="max-h-[50vh] space-y-2 overflow-y-auto">
                {rows.map((r) => (
                  <div key={r.id} className={cn("grid items-center gap-2 rounded-xl border p-2 md:grid-cols-[1fr_11rem_9rem_auto]", r.state === "done" && "opacity-60")}>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium" dir="auto">{r.file.name}</div>
                      <div className="text-[11px] text-muted-foreground">{(r.file.size / 1024).toFixed(0)} ك.ب {r.state === "done" ? "· ✓ تم" : r.state === "busy" ? "· جاري الرفع…" : r.err ? `· ${r.err}` : ""}</div>
                    </div>
                    <select className="field h-10" value={r.emp} disabled={r.state === "done" || busy} onChange={(e) => set(r.id, { emp: e.target.value })} aria-label="الموظف">
                      <option value="">— اختر الموظف —</option>
                      {emps.map((e) => (
                        <option key={e.id} value={e.id}>{e.name}</option>
                      ))}
                    </select>
                    <select className="field h-10" value={r.kind} disabled={r.state === "done" || busy} onChange={(e) => set(r.id, { kind: e.target.value as DocKind })} aria-label="النوع">
                      {Object.entries(KIND_LABEL).filter(([k]) => k !== "letter").map(([k, l]) => (
                        <option key={k} value={k}>{l}</option>
                      ))}
                    </select>
                    {r.state !== "done" && !busy ? (
                      <Button size="icon" variant="ghost" aria-label="إزالة" onClick={() => setRows((x) => x.filter((y) => y.id !== r.id))}>
                        <X />
                      </Button>
                    ) : <span />}
                  </div>
                ))}
              </div>
              <Button className="w-full" disabled={busy || !ready} onClick={uploadAll}>
                {busy ? "جاري الرفع…" : `رفع ${ready} ملف`}
              </Button>
            </>
          ) : null}
        </div>
      </Modal>
    </>
  );
}
