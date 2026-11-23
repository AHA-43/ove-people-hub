import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo, Inp, F } from "@/components/ove/ui";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "تسجيل الدخول – OVE" },
      { name: "description", content: "دخول مالك نظام الموارد البشرية في OVE." },
      { property: "og:title", content: "تسجيل الدخول – OVE" },
      { property: "og:description", content: "دخول مالك نظام الموارد البشرية في OVE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      // Single-owner system: the owner account already exists, so this page only signs in.
      const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
      if (error) throw error;
      nav({ to: "/dashboard", replace: true });
    } catch (err: any) {
      toast.error(err?.message === "Invalid login credentials" ? "البريد أو كلمة المرور غير صحيحة" : err?.message || "تعذّر الدخول");
    } finally { setBusy(false); }
  }

  return (
    <div className="grid min-h-screen md:grid-cols-[1.1fr_1fr]">
      <aside className="hero-forest relative flex flex-col justify-between overflow-hidden px-8 pb-24 pt-10 md:p-12">
        <div className="pointer-events-none absolute -top-32 -start-24 size-96 rounded-full bg-olive/15" />
        <div className="pointer-events-none absolute -bottom-24 end-0 size-72 rounded-full bg-white/5" />
        <div className="relative"><Logo size="lg" /></div>
        <div className="relative mt-10 md:mt-0">
          <h2 className="text-3xl font-bold leading-snug md:text-4xl">إدارة فريقك<br />بكل وضوح.</h2>
          <p className="mt-3 max-w-sm text-white/70">الجداول، البصمات، الإجازات، السلف والرواتب لفروع OVE الثلاثة في مكان واحد.</p>
          <div className="mt-6 hidden flex-wrap gap-2 md:flex">
            {["فرع الروضة", "فرع السلام", "فرع الملك"].map((b) => (
              <span key={b} className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs">{b}</span>
            ))}
          </div>
        </div>
        <p className="relative mt-8 hidden text-xs text-white/45 md:block">مؤسسة الرباعية المتميزة لتقديم المشروبات</p>
      </aside>
      <div className="relative z-10 -mt-16 flex items-start justify-center px-5 pb-10 md:mt-0 md:items-center">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-[2rem] border border-black/5 bg-card p-7 shadow-lift animate-in fade-in slide-in-from-bottom-3 duration-500">
          <div className="mb-2 text-center">
            <h1 className="text-xl font-bold text-primary">أهلاً بعودتك 👋</h1>
            <p className="mt-1 text-sm text-muted-foreground">سجّل الدخول إلى لوحة الإدارة</p>
          </div>
          <F label="البريد الإلكتروني"><Inp type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} /></F>
          <F label="كلمة المرور"><Inp type="password" dir="ltr" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} /></F>
          <Button type="submit" className="h-12 w-full rounded-2xl bg-gradient-to-l from-[#1e3a20] to-[#335833] text-base shadow-glow" disabled={busy}>{busy ? "..." : "دخول"}</Button>
        </form>
      </div>
    </div>
  );
}
