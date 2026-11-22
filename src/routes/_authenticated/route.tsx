import { createFileRoute, Outlet, redirect, Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Home, Users, CalendarDays, Fingerprint, Menu, Plane, FileText, Network, History, Database, LogOut, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { loadAll, loaded, useStore } from "@/lib/store";
import { Logo } from "@/components/ove/ui";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: Shell,
});

const MAIN = [
  { to: "/dashboard", label: "الرئيسية", icon: Home },
  { to: "/employees", label: "الموظفون", icon: Users },
  { to: "/schedule", label: "الجدول", icon: CalendarDays },
  { to: "/attendance", label: "الحضور", icon: Fingerprint },
] as const;
const MORE = [
  { to: "/leave", label: "الإجازات", icon: Plane },
  { to: "/payroll", label: "الرواتب", icon: Wallet },
  { to: "/contracts", label: "العقود", icon: FileText },
  { to: "/org", label: "الهيكل التنظيمي", icon: Network },
  { to: "/audit", label: "سجل التتبع", icon: History },
  { to: "/data", label: "البيانات والإعدادات", icon: Database },
] as const;

function Shell() {
  useStore();
  const [err, setErr] = useState("");
  const [more, setMore] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();
  useEffect(() => { if (!loaded) loadAll().catch((e) => setErr(e?.message || "تعذّر تحميل البيانات")); }, []);

  async function signOut() {
    await supabase.auth.signOut();
    nav({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen pb-24 md:pb-8">
      <header className="sticky top-0 z-30 bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/dashboard"><Logo size="sm" /></Link>
          <nav className="hidden md:flex items-center gap-1 text-sm">
            {[...MAIN, ...MORE].map((i) => (
              <Link key={i.to} to={i.to} className="rounded-full px-3 py-1.5 opacity-80 hover:opacity-100" activeProps={{ className: "bg-primary-foreground/15 opacity-100" }}>{i.label}</Link>
            ))}
          </nav>
          <button onClick={signOut} className="flex items-center gap-1 text-xs opacity-80 hover:opacity-100" aria-label="تسجيل الخروج"><LogOut className="size-4" /><span className="hidden sm:inline">خروج</span></button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5">
        {err ? <div className="card-soft text-destructive">{err}</div> : !loaded ? <div className="py-20 text-center text-muted-foreground">جاري التحميل…</div> : <Outlet />}
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-30 border-t bg-card md:hidden">
        <div className="grid grid-cols-5">
          {MAIN.map((i) => (
            <Link key={i.to} to={i.to} className="flex flex-col items-center gap-1 py-2.5 text-[11px] text-muted-foreground" activeProps={{ className: "text-primary font-semibold" }}>
              <i.icon className="size-5" />{i.label}
            </Link>
          ))}
          <button onClick={() => setMore(true)} className={cn("flex flex-col items-center gap-1 py-2.5 text-[11px] text-muted-foreground", MORE.some((m) => loc.pathname.startsWith(m.to)) && "text-primary font-semibold")}>
            <Menu className="size-5" />المزيد
          </button>
        </div>
      </nav>
      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent side="bottom" dir="rtl" className="rounded-t-3xl">
          <SheetHeader><SheetTitle className="text-start text-primary">المزيد</SheetTitle></SheetHeader>
          <div className="grid grid-cols-2 gap-2 p-4">
            {MORE.map((i) => (
              <Link key={i.to} to={i.to} onClick={() => setMore(false)} className="flex items-center gap-2 rounded-xl border bg-background p-3 text-sm">
                <i.icon className="size-4 text-sage" />{i.label}
              </Link>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
