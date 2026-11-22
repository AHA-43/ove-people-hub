import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

// leave_requests / shift_swaps come from the employee-app SQL and are not in the generated types.
const count = async (t: string) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { count: n, error } = await (supabase.from as any)(t)
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");
  return error ? 0 : n || 0;
};

/** Shows how many employee-app requests are waiting for a decision. Hidden when there are none. */
export function PendingBanner() {
  const [n, setN] = useState({ leave: 0, swap: 0, adv: 0 });
  useEffect(() => {
    let alive = true;
    const load = () =>
      Promise.all([count("leave_requests"), count("shift_swaps"), count("advance_requests")])
        .then(([leave, swap, adv]) => alive && setN({ leave, swap, adv }))
        .catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  if (!n.leave && !n.swap && !n.adv) return null;
  const parts = [
    n.leave ? `${n.leave} طلب إجازة` : "",
    n.swap ? `${n.swap} طلب تبديل وردية` : "",
    n.adv ? `${n.adv} طلب سلفة` : "",
  ]
    .filter(Boolean)
    .join("، ");
  return (
    <Link
      to="/leave"
      className="mt-4 flex items-center gap-3 rounded-xl border border-primary/40 bg-primary/5 px-4 py-3 text-primary hover:bg-primary/10"
    >
      <Bell className="h-5 w-5 shrink-0" />
      <span className="font-semibold">بانتظار قرارك: {parts}</span>
      <span className="ms-auto text-sm underline">افتح الطلبات</span>
    </Link>
  );
}
