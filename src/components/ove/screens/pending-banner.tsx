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

const unread = async (t: string) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { count: n, error } = await (supabase.from as any)(t).select("id", { count: "exact", head: true }).eq("is_read", false);
  return error ? 0 : n || 0;
};

/** Pending employee-app requests, refreshed every minute. */
export function usePending() {
  const [n, setN] = useState({ leave: 0, swap: 0, adv: 0, docs: 0, perm: 0, letter: 0, punch: 0, other: 0, obj: 0, iban: 0, sug: 0 });
  useEffect(() => {
    let alive = true;
    const load = () =>
      Promise.all([count("leave_requests"), count("shift_swaps"), count("advance_requests"), count("emp_documents"), count("permission_requests"), count("letter_requests"), count("punch_requests"), count("other_requests"), count("penalty_objections"), count("iban_requests"), unread("suggestions")])
        .then(([leave, swap, adv, docs, perm, letter, punch, other, obj, iban, sug]) => alive && setN({ leave, swap, adv, docs, perm, letter, punch, other, obj, iban, sug }))
        .catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return n;
}

/** Shows how many employee-app requests are waiting for a decision. Hidden when there are none. */
export function PendingBanner() {
  const n = usePending();
  if (!n.leave && !n.swap && !n.adv && !n.docs && !n.perm && !n.letter && !n.punch && !n.other) return null;
  const parts = [
    n.leave ? `${n.leave} طلب إجازة` : "",
    n.swap ? `${n.swap} طلب تبديل دوام` : "",
    n.adv ? `${n.adv} طلب سلفة` : "",
    n.docs ? `${n.docs} مستند للمراجعة` : "",
    n.perm ? `${n.perm} طلب استئذان` : "",
    n.letter ? `${n.letter} طلب خطاب` : "",
    n.punch ? `${n.punch} طلب بصمة يدوية` : "",
    n.other ? `${n.other} طلب آخر` : "",
  ]
    .filter(Boolean)
    .join("، ");
  return (
    <Link
      to="/inbox"
      className="group mt-4 flex items-center gap-3 rounded-2xl border border-gold/30 bg-sand/70 px-4 py-3 text-[#6b4a12] shadow-soft transition hover:shadow-lift"
    >
      <span className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold text-white">
        <Bell className="h-5 w-5" />
        <span className="absolute -top-1 -end-1 size-3 animate-ping rounded-full bg-gold/70" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{n.leave + n.swap + n.adv + n.docs + n.perm + n.letter + n.punch + n.other} طلب بانتظار قرارك</span>
        <span className="block truncate text-xs font-medium opacity-80">{parts}</span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/70 px-3 py-1 text-sm font-medium transition group-hover:bg-white">افتح ←</span>
    </Link>
  );
}

/** On the leave page: a short pointer to the inbox when something is waiting. */
export function InboxLink() {
  const n = usePending();
  const total = n.leave + n.swap + n.adv + n.docs + n.perm + n.letter + n.punch + n.other;
  if (!total) return null;
  return (
    <Link to="/inbox" className="mb-5 flex items-center gap-2 rounded-2xl border border-gold/30 bg-sand/70 px-4 py-3 text-sm font-semibold text-[#6b4a12] shadow-soft">
      <Bell className="size-4" />
      {total} طلب بانتظار قرارك
      <span className="ms-auto">افتح الطلبات ←</span>
    </Link>
  );
}
