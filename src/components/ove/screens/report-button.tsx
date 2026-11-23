/* eslint-disable @typescript-eslint/no-explicit-any -- untyped tables from the employee-app SQL */
import { useState } from "react";
import { FileDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { downloadSchedulePdf } from "@/lib/schedule-pdf";
import { monthlyReportHtml, type PayrollInfo } from "@/lib/monthly-report";
import { useStore } from "@/lib/store";

/** Downloads the owner's monthly report (PDF) for month `m` (YYYY-MM). */
export function ReportButton({ month, variant = "default", label }: { month: string; variant?: "default" | "outline"; label?: string }) {
  const s = useStore();
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try {
      const { data } = await (supabase.from as any)("payroll_runs").select("total,count,note").eq("month", month).maybeSingle();
      const pay: PayrollInfo = data ? { paid: true, total: +data.total, count: +data.count, note: data.note || undefined } : null;
      const { data: rs } = await (supabase.from as any)("emp_ratings").select("emp_id,score,note").eq("month", month);
      await downloadSchedulePdf(monthlyReportHtml(s, month, pay, rs || []), `ove-report-${month}.pdf`, "portrait");
    } catch {
      toast.error("تعذّر إنشاء التقرير");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button variant={variant} disabled={busy} onClick={go}>
      <FileDown />
      {busy ? "جاري التجهيز…" : label || "التقرير الشهري PDF"}
    </Button>
  );
}
