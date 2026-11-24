import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

/** Red banner when the 15-minute background job (reminders, absence alerts) has not run for 45+ minutes. Hidden when healthy or not set up. */
export function HealthBanner() {
  const [mins, setMins] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- table from the employee-app SQL (031)
      const { data, error } = await (supabase.from as any)("system_heartbeat").select("beat_at").eq("id", 1).maybeSingle();
      if (!alive || error || !data) return;
      setMins(Math.round((Date.now() - new Date(data.beat_at).getTime()) / 60000));
    };
    load();
    const t = setInterval(load, 120_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  if (mins < 45) return null;
  return (
    <div role="alert" className="mt-4 flex items-center gap-3 rounded-2xl border border-st-red/30 bg-st-red-soft px-4 py-3 text-st-red">
      <ShieldAlert className="size-5 shrink-0" />
      <span className="font-semibold">
        التنبيهات التلقائية (تذكير الدوام وتنبيه الغياب) متوقفة منذ {mins >= 120 ? `${Math.round(mins / 60)} ساعة` : `${mins} دقيقة`}. تواصل معي لفحصها.
      </span>
    </div>
  );
}
