import { createFileRoute, Outlet, redirect, Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Home, Users, CalendarDays, Fingerprint, Menu, Plane, FileText, Network, History, Database, LogOut, Wallet, Megaphone, Package, BarChart3, Star, Smartphone, Inbox, UserSearch, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { hasUnsaved, loadAll, loaded, loadedAt, useStore, userEmail } from "@/lib/store";
import { F, Inp, Logo, Modal } from "@/components/ove/ui";
import { Button } from "@/components/ui/button";
import { usePending } from "@/components/ove/screens/pending-banner";
import { ProfileHost, SearchButton, SearchPalette } from "@/components/ove/screens/profile";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { initReadOnly } from "@/lib/readonly";
import { NoteHost } from "@/components/ove/note-dialog";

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
  { to: "/inbox", label: "الطلبات", icon: Inbox },
  { to: "/employees", label: "الموظفون", icon: Users },
  { to: "/schedule", label: "الجدول", icon: CalendarDays },
] as const;
const MORE = [
  { to: "/attendance", label: "الحضور", icon: Fingerprint },
  { to: "/insights", label: "لوحة المؤشرات", icon: BarChart3 },
  { to: "/ratings", label: "تقييم الأداء", icon: Star },
  { to: "/candidates", label: "المرشحون", icon: UserSearch },
  { to: "/app-punch", label: "بصمة التطبيق", icon: Smartphone },
  { to: "/leave", label: "الإجازات والسلف", icon: Plane },
  { to: "/payroll", label: "الرواتب", icon: Wallet },
  { to: "/announcements", label: "الإعلانات", icon: Megaphone },
  { to: "/contracts", label: "العقود", icon: FileText },
  { to: "/custody", label: "العُهد", icon: Package },
  { to: "/org", label: "الهيكل التنظيمي", icon: Network },
  { to: "/audit", label: "سجل التتبع", icon: History },
  { to: "/data", label: "البيانات والإعدادات", icon: Database },
] as const;

function Shell() {
  useStore();
  const [err, setErr] = useState("");
  const [more, setMore] = useState(false);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [pBusy, setPBusy] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();
  const pending = usePending();
  const waiting = pending.leave + pending.swap + pending.adv + pending.docs + pending.perm + pending.letter + pending.punch + pending.other + pending.obj + pending.iban + pending.sug;
  const [readOnly, setRo] = useState(false);
  useEffect(() => { void initReadOnly().then(setRo); }, []);
  // The data on screen can go stale (employees punch, requests arrive, the database is edited). When the page comes back into
  // view after a while, reload it, unless there are unsaved changes, so a later save never overwrites newer data.
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== "visible" || !loaded || Date.now() - loadedAt < 120_000 || hasUnsaved()) return;
      loadAll().catch(() => {});
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => { document.removeEventListener("visibilitychange", back); window.removeEventListener("focus", back); };
  }, []);
  useEffect(() => { if (!loaded) loadAll().catch((e) => setErr(e?.message || "تعذّر تحميل البيانات")); }, []);

  async function signOut() {
    await supabase.auth.signOut();
    nav({ to: "/auth", replace: true });
  }

  async function updatePassword(ev: React.FormEvent) {
    ev.preventDefault();
    if (p1.length < 8) {
      toast.error("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
      return;
    }
    if (p1 !== p2) {
      toast.error("كلمتا المرور غير متطابقتين");
      return;
    }
    setPBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: p1 });
      if (error) {
        toast.error(error.message || "تعذّر تغيير كلمة المرور");
        return;
      }
      toast.success("تم تحديث كلمة المرور بنجاح");
      setP1("");
      setP2("");
      setPwdOpen(false);
    } finally {
      setPBusy(false);
    }
  }

  const badge = (to: NavTo) =>
    to === "/inbox" && waiting ? (
      <span className="ms-auto inline-flex min-w-5 items-center justify-center rounded-full bg-gold px-1.5 text-[11px] font-bold text-white">{waiting}</span>
    ) : null;

  return (
    <div className="min-h-screen pb-28 md:pb-10 md:ps-64">
      <NoteHost />
      {readOnly && <div className="bg-gold/15 px-4 py-1.5 text-center text-xs font-medium text-foreground">وضع المشاهدة — يمكنك الاطلاع على كل شيء بدون تعديل</div>}
      {/* Desktop sidebar (start side = right in RTL) */}
      <aside className="hero-forest fixed inset-y-0 start-0 z-40 hidden w-64 flex-col p-4 md:flex">
        <Link to="/dashboard" className="mb-8 mt-2 flex items-center gap-3 px-2">
          <Logo size="md" />
          <span className="text-xs leading-tight text-white/60">
            الموارد
            <br />
            البشرية
          </span>
        </Link>
        <SearchButton className="mb-4 w-full justify-start gap-2 rounded-xl border border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white" />
        <NavGroup title="الأساسية">
          {MAIN.map((i) => <SideLink key={i.to} to={i.to} label={i.label} icon={i.icon} extra={badge(i.to)} />)}
        </NavGroup>
        <NavGroup title="الإدارة">
          {MORE.map((i) => <SideLink key={i.to} to={i.to} label={i.label} icon={i.icon} extra={badge(i.to)} />)}
        </NavGroup>
        <div className="mt-auto rounded-2xl border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-olive font-bold text-forest-deep">م</span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">{readOnly ? "حساب مشاهدة" : "الإدارة"}</div>
              <div className="truncate text-[11px] text-white/55" dir="ltr">{userEmail || "OVE Café"}</div>
            </div>
            <button data-ro-keep="1" onClick={() => setPwdOpen(true)} className="inline-flex size-8 items-center justify-center rounded-xl text-white/70 transition hover:bg-white/10 hover:text-white" aria-label="تغيير كلمة المرور" title="تغيير كلمة المرور">
              <KeyRound className="size-4" />
            </button>
            <button onClick={signOut} className="inline-flex size-8 items-center justify-center rounded-xl text-white/70 transition hover:bg-white/10 hover:text-white" aria-label="تسجيل الخروج" title="تسجيل الخروج">
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="hero-forest sticky top-0 z-30 md:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link to="/dashboard"><Logo size="sm" /></Link>
          <div className="flex items-center gap-2">
            <SearchButton className="h-8 rounded-full border border-white/15 bg-white/10 px-3 text-white hover:bg-white/20 hover:text-white" />
            <button data-ro-keep="1" onClick={() => setPwdOpen(true)} className="inline-flex size-8 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white" aria-label="تغيير كلمة المرور" title="تغيير كلمة المرور"><KeyRound className="size-3.5" /></button>
            <button onClick={signOut} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs" aria-label="تسجيل الخروج"><LogOut className="size-3.5" />خروج</button>
          </div>
        </div>
      </header>

      <main key={loc.pathname} className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8 animate-in fade-in duration-300">
        {err ? <div className="card-soft text-destructive">{err}</div> : !loaded ? <Loading /> : <Outlet />}
      </main>

      <Modal title="تغيير كلمة المرور" open={pwdOpen} onClose={() => { setPwdOpen(false); setP1(""); setP2(""); }}>
        <form className="space-y-4" onSubmit={updatePassword}>
          {userEmail ? (
            <p className="text-xs text-muted-foreground">
              الحساب: <span className="font-mono" dir="ltr">{userEmail}</span>
            </p>
          ) : null}
          <F label="كلمة المرور الجديدة">
            <Inp required type="password" dir="ltr" minLength={8} autoComplete="new-password" placeholder="8 أحرف على الأقل" value={p1} onChange={(e) => setP1(e.target.value)} />
          </F>
          <F label="تأكيد كلمة المرور الجديدة">
            <Inp required type="password" dir="ltr" minLength={8} autoComplete="new-password" placeholder="أعد كتابة كلمة المرور" value={p2} onChange={(e) => setP2(e.target.value)} />
          </F>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" data-ro-keep="1" onClick={() => { setPwdOpen(false); setP1(""); setP2(""); }}>
              إلغاء
            </Button>
            <Button type="submit" data-ro-keep="1" disabled={pBusy}>
              {pBusy ? "جاري التحديث..." : "تحديث كلمة المرور"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Mobile floating tab bar */}
      <nav className="fixed inset-x-3 bottom-3 z-30 rounded-[1.75rem] border border-black/5 bg-card/90 p-1.5 shadow-lift backdrop-blur-xl md:hidden">
        <div className="grid grid-cols-5">
          {MAIN.map((i) => (
            <Link key={i.to} to={i.to} className="group flex flex-col items-center gap-1 py-1 text-[11px] text-muted-foreground" activeProps={{ className: "is-active text-primary font-bold" }}>
              <span className="relative inline-flex h-8 w-14 items-center justify-center rounded-2xl transition group-[.is-active]:bg-primary group-[.is-active]:text-primary-foreground group-[.is-active]:shadow-glow">
                <i.icon className="size-5" />
                {i.to === "/inbox" && waiting ? <span className="absolute -top-1 end-2 inline-flex min-w-4 items-center justify-center rounded-full border-2 border-card bg-gold px-1 text-[9px] font-bold text-white">{waiting}</span> : null}
              </span>
              {i.label}
            </Link>
          ))}
          <button onClick={() => setMore(true)} className={cn("group flex flex-col items-center gap-1 py-1 text-[11px] text-muted-foreground", MORE.some((m) => loc.pathname.startsWith(m.to)) && "is-active text-primary font-bold")}>
            <span className="relative inline-flex h-8 w-14 items-center justify-center rounded-2xl transition group-[.is-active]:bg-primary group-[.is-active]:text-primary-foreground">
              <Menu className="size-5" />
            </span>
            المزيد
          </button>
        </div>
      </nav>
      <ProfileHost />
      <SearchPalette />
      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent side="bottom" dir="rtl" className="rounded-t-[2rem]">
          <SheetHeader><SheetTitle className="text-start text-primary">المزيد</SheetTitle></SheetHeader>
          <div className="grid grid-cols-2 gap-2.5 p-4 pt-0">
            {MORE.map((i) => (
              <Link key={i.to} to={i.to} onClick={() => setMore(false)} className="flex items-center gap-3 rounded-2xl border border-black/5 bg-background p-3 text-sm font-medium shadow-soft">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-accent text-primary"><i.icon className="size-4" /></span>
                {i.label}
                {badge(i.to)}
              </Link>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function NavGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <div className="mb-2 px-3 text-[11px] font-medium tracking-wide text-white/45">{title}</div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

type NavTo = (typeof MAIN)[number]["to"] | (typeof MORE)[number]["to"];
function SideLink({ to, label, icon: Icon, extra }: { to: NavTo; label: string; icon: React.ComponentType<{ className?: string }>; extra?: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/70 transition hover:bg-white/8 hover:text-white"
      activeProps={{ className: "is-active bg-white/12 !text-white font-semibold shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]" }}
    >
      <span className="absolute inset-y-2 start-0 w-1 rounded-full bg-olive opacity-0 transition group-[.is-active]:opacity-100" />
      <Icon className="size-[18px] shrink-0 opacity-80 group-[.is-active]:text-olive group-[.is-active]:opacity-100" />
      {label}
      {extra}
    </Link>
  );
}

function Loading() {
  return (
    <div className="space-y-4">
      <div className="h-44 animate-pulse rounded-3xl bg-primary/10" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-3xl bg-card shadow-soft" />)}
      </div>
      <div className="h-64 animate-pulse rounded-3xl bg-card shadow-soft" />
    </div>
  );
}
