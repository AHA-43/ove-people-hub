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
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
        if (error) throw error;
        nav({ to: "/dashboard", replace: true });
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        if (data.session) nav({ to: "/dashboard", replace: true });
        else toast.success("تم إنشاء الحساب. افتح بريدك واضغط رابط التأكيد ثم سجّل الدخول.");
      }
    } catch (err: any) {
      toast.error(err?.message === "Invalid login credentials" ? "البريد أو كلمة المرور غير صحيحة" : err?.message || "تعذّر الدخول");
    } finally { setBusy(false); }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-5">
      <div className="text-primary mb-8"><Logo size="lg" /></div>
      <form onSubmit={submit} className="card-soft w-full max-w-sm space-y-4">
        <h1 className="text-lg font-bold text-primary text-center">{mode === "in" ? "تسجيل الدخول" : "إنشاء حساب المالك"}</h1>
        <F label="البريد الإلكتروني"><Inp type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} /></F>
        <F label="كلمة المرور"><Inp type="password" dir="ltr" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} /></F>
        <Button type="submit" className="w-full h-11 rounded-xl" disabled={busy}>{busy ? "..." : mode === "in" ? "دخول" : "إنشاء الحساب"}</Button>
        <button type="button" className="w-full text-sm text-muted-foreground underline-offset-4 hover:underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "أول مرة؟ أنشئ حساب المالك" : "عندي حساب، تسجيل الدخول"}
        </button>
      </form>
      <p className="mt-6 text-xs text-muted-foreground">مؤسسة الرباعية المتميزة لتقديم المشروبات</p>
    </div>
  );
}
