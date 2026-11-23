/* eslint-disable @typescript-eslint/no-explicit-any -- untyped tables from the employee-app SQL */
import { useCallback, useEffect, useState } from "react";
import { Megaphone, Pin, PinOff, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { TODAY, addD } from "@/lib/engine";
import { useStore } from "@/lib/store";
import { F, Grid, Inp, PageTitle, Sel, Tag } from "../ui";
import { cn } from "@/lib/utils";

type Ann = {
  id: string;
  branch: string;
  title: string;
  body: string;
  author: string;
  author_kind: "hr" | "manager";
  pinned: boolean;
  expires_on: string | null;
  created_at: string;
};
const table = () => (supabase.from as any)("announcements");
const DAYS: [string, string][] = [["3", "3 أيام"], ["7", "أسبوع"], ["14", "أسبوعان"], ["30", "شهر"], ["0", "بدون انتهاء"]];

/** Company / branch announcements: shown on the employee app home and sent as a notification. */
export function Announcements() {
  const s = useStore();
  const [rows, setRows] = useState<Ann[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ branch: "", title: "", body: "", days: "7", pinned: false });

  const load = useCallback(async () => {
    const { data, error } = await table().select("*").order("created_at", { ascending: false }).limit(100);
    if (error) setMissing(true);
    else setRows(data || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function post(ev: React.FormEvent) {
    ev.preventDefault();
    if (!f.title.trim()) return;
    setBusy(true);
    const { error } = await table().insert({
      branch: f.branch,
      title: f.title.trim().slice(0, 120),
      body: f.body.trim().slice(0, 1000),
      author: "الإدارة",
      author_kind: "hr",
      pinned: f.pinned,
      expires_on: f.days === "0" ? null : addD(TODAY, +f.days),
    });
    setBusy(false);
    if (error) return void toast.error("تعذّر نشر الإعلان");
    toast.success("نُشر الإعلان ووصل الموظفين إشعار به.");
    setF({ ...f, title: "", body: "", pinned: false });
    load();
  }

  async function update(a: Ann, patch: Partial<Ann>) {
    const { error } = await table().update(patch).eq("id", a.id);
    if (error) toast.error("تعذّر الحفظ");
    load();
  }
  async function remove(a: Ann) {
    if (!window.confirm(`حذف الإعلان «${a.title}»؟`)) return;
    const { error } = await table().delete().eq("id", a.id);
    if (error) toast.error("تعذّر الحذف");
    load();
  }

  const active = (a: Ann) => !a.expires_on || a.expires_on >= TODAY;
  return (
    <>
      <PageTitle sub="تظهر في الصفحة الرئيسية لتطبيق الموظفين ويوصلهم إشعار على الجوال">الإعلانات</PageTitle>
      {missing ? (
        <div className="card-soft text-sm text-muted-foreground">ميزة الإعلانات تحتاج تحديث قاعدة البيانات أولاً.</div>
      ) : (
        <>
          <form onSubmit={post} className="card-soft mb-6 space-y-4">
            <h2 className="flex items-center gap-2 font-bold text-primary">
              <Megaphone className="size-5 text-gold" />
              إعلان جديد
            </h2>
            <Grid>
              <F label="لمن؟">
                <Sel value={f.branch} onChange={(e) => setF({ ...f, branch: e.target.value })} options={[["", "كل الفروع"], ...s.cfg.branches]} />
              </F>
              <F label="مدة الظهور">
                <Sel value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })} options={DAYS} />
              </F>
              <F label="العنوان" wide>
                <Inp required maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="مثال: اجتماع الموظفين يوم الخميس" />
              </F>
              <F label="التفاصيل" wide>
                <Textarea rows={3} maxLength={1000} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} className="rounded-xl" />
              </F>
            </Grid>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={f.pinned} onChange={(e) => setF({ ...f, pinned: e.target.checked })} />
                تثبيت في أعلى القائمة
              </label>
              <Button type="submit" disabled={busy || !f.title.trim()} className="ms-auto shadow-glow">
                <Send />
                {busy ? "جاري النشر…" : "نشر وإشعار الموظفين"}
              </Button>
            </div>
          </form>
          {!rows ? null : !rows.length ? (
            <p className="py-8 text-center text-sm text-muted-foreground">لا توجد إعلانات بعد.</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {rows.map((a) => (
                <article key={a.id} className={cn("card-soft flex gap-3", a.pinned && "ring-2 ring-olive", !active(a) && "opacity-60")}>
                  <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-2xl", a.author_kind === "hr" ? "bg-primary text-primary-foreground" : "bg-sand text-gold")}>
                    {a.pinned ? <Pin className="size-5" /> : <Megaphone className="size-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold">{a.title}</h3>
                    {a.body ? <p className="mt-1 whitespace-pre-line text-sm">{a.body}</p> : null}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <Tag c={a.author_kind === "hr" ? "t-g" : "t-y"}>{a.author_kind === "hr" ? "الإدارة" : `مدير الفرع: ${a.author}`}</Tag>
                      <Tag>{a.branch || "كل الفروع"}</Tag>
                      <span>{new Date(a.created_at).toLocaleDateString("ar-SA", { calendar: "gregory" })}</span>
                      {a.expires_on ? <span>· {active(a) ? `يظهر حتى ${a.expires_on}` : "منتهي"}</span> : null}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <Button size="icon" variant="ghost" title={a.pinned ? "إلغاء التثبيت" : "تثبيت"} aria-label="تثبيت" onClick={() => update(a, { pinned: !a.pinned })}>
                      {a.pinned ? <PinOff /> : <Pin />}
                    </Button>
                    <Button size="icon" variant="ghost" title="حذف" aria-label="حذف" onClick={() => remove(a)}>
                      <Trash2 />
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
