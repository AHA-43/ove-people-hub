/* eslint-disable @typescript-eslint/no-explicit-any -- untyped table from the employee-app SQL (023) */
import { useCallback, useEffect, useState } from "react";
import { DatabaseBackup, FileSpreadsheet, RefreshCw } from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Tag } from "../ui";

type Backup = { id: string; taken_at: string; kind: "weekly" | "manual"; size_bytes: number };
const table = () => (supabase.from as any)("hr_backups");

// Sheet names (Excel max 31 chars) for each backed-up table.
const NAMES: Record<string, string> = {
  employees: "الموظفون", attendance: "الحضور", roster: "الجدول", overrides: "تعديلات الحضور", leaves: "الإجازات",
  aliases: "مطابقات البصمة", att_months: "أشهر البصمة", closed_months: "الأشهر المقفلة", schedule_pubs: "نشر الجدول",
  settings: "الإعدادات", leave_requests: "طلبات الإجازة", advance_requests: "طلبات السلف", shift_swaps: "تبديل الدوام",
  permission_requests: "الاستئذان", letter_requests: "الخطابات", penalties: "الجزاءات", payroll_runs: "اعتماد الرواتب",
  payslips: "قسائم الرواتب", emp_documents: "المستندات", emp_assets: "العهد", announcements: "الإعلانات", emp_ratings: "التقييم",
};
const cell = (v: any) => (v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : v);

/** Turns a backup (one JSON per table) into an Excel workbook with one sheet per table. */
export function backupToXlsx(data: Record<string, any[]>, fileName: string) {
  const wb = XLSX.utils.book_new();
  for (const [t, rows] of Object.entries(data)) {
    const list = (rows || []).map((r) => {
      const { owner_id: _o, ...rest } = r;
      return Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, cell(v)]));
    });
    const ws = list.length ? XLSX.utils.json_to_sheet(list) : XLSX.utils.aoa_to_sheet([["لا توجد بيانات"]]);
    XLSX.utils.book_append_sheet(wb, ws, (NAMES[t] || t).slice(0, 31));
  }
  XLSX.writeFile(wb, fileName);
}

/** Weekly automatic backups (Friday 04:00 Riyadh, last 8 kept) + "backup now". */
export function Backups() {
  const [rows, setRows] = useState<Backup[] | null>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await table().select("id,taken_at,kind,size_bytes").order("taken_at", { ascending: false });
    setRows(error ? [] : data || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function download(b: Backup) {
    setBusy(b.id);
    try {
      const { data, error } = await table().select("data").eq("id", b.id).single();
      if (error || !data) throw error;
      backupToXlsx(data.data, `ove-backup-${b.taken_at.slice(0, 10)}.xlsx`);
    } catch {
      toast.error("تعذّر تنزيل النسخة");
    } finally {
      setBusy("");
    }
  }
  async function now() {
    setBusy("now");
    const { error } = await (supabase.rpc as any)("hr_backup_now");
    setBusy("");
    if (error) return void toast.error("تعذّر أخذ نسخة");
    toast.success("تم أخذ نسخة احتياطية الآن");
    load();
  }

  const fmt = (iso: string) => new Date(iso).toLocaleString("ar-SA", { calendar: "gregory", dateStyle: "medium", timeStyle: "short" });
  return (
    <section className="border-b py-6">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="flex items-center gap-2 font-semibold text-primary">
          <DatabaseBackup className="size-5" />
          النسخ الاحتياطية التلقائية
        </h2>
        <Button size="sm" variant="outline" className="ms-auto" disabled={!!busy} onClick={now}>
          <RefreshCw className={busy === "now" ? "animate-spin" : ""} />
          نسخة الآن
        </Button>
      </div>
      <p className="mb-3 text-sm text-muted-foreground">يأخذ النظام نسخة كاملة من كل البيانات كل جمعة الساعة 4 الفجر، ويحتفظ بآخر 8 نسخ. نزّل أي نسخة كملف Excel (ورقة لكل جدول).</p>
      {!rows ? null : !rows.length ? (
        <p className="text-sm text-muted-foreground">لا توجد نسخ بعد. أول نسخة تلقائية يوم الجمعة.</p>
      ) : (
        <ul className="divide-y divide-black/5 rounded-2xl bg-card">
          {rows.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <span className="font-medium">{fmt(b.taken_at)}</span>
              <Tag c={b.kind === "weekly" ? "t-g" : "t-m"}>{b.kind === "weekly" ? "تلقائية" : "يدوية"}</Tag>
              <span className="text-xs text-muted-foreground">{Math.round(b.size_bytes / 1024)} KB</span>
              <Button size="sm" className="ms-auto" disabled={!!busy} onClick={() => download(b)}>
                <FileSpreadsheet />
                {busy === b.id ? "جاري التجهيز…" : "تنزيل Excel"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
