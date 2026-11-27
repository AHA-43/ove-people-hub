/* eslint-disable @typescript-eslint/no-explicit-any -- the shared HR store is untyped (engine port) */
import { useCallback, useEffect, useState } from "react";
import { BellRing, Check, MessageCircle, Send, Smartphone, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { sendInvite, type InviteResult } from "@/lib/invite";
import { isTestEmployee } from "@/lib/schedule-pdf";
import { useStore } from "@/lib/store";
import { Modal, Sel } from "../ui";
import { cn } from "@/lib/utils";

export type Account = {
  emp_id: string;
  signed_up: boolean;
  via: "email" | "phone" | null;
  last_sign_in: string | null;
  push: boolean;
  invite_sent: string | null;
  invite_used: string | null;
  invite_expires: string | null;
};

const listeners = new Set<() => void>();
/** Lets other screens (after sending invites) ask every account list to refresh. */
export const refreshAccounts = () => listeners.forEach((f) => f());

/** Employee app sign-up status per employee (null while loading or before the database step exists). */
export function useAccounts() {
  const [map, setMap] = useState<Map<string, Account> | null>(null);
  const load = useCallback(() => {
    (supabase.rpc as any)("hr_account_status").then(({ data, error }: { data: Account[] | null; error: unknown }) => {
      if (!error && data) setMap(new Map(data.map((a) => [a.emp_id, a])));
    });
  }, []);
  useEffect(() => {
    load();
    listeners.add(load);
    return () => {
      listeners.delete(load);
    };
  }, [load]);
  return map;
}

const upsertInvite = (row: Record<string, unknown>) =>
  (supabase.from as any)("phone_invites").upsert(row, { onConflict: "owner_id,emp_id" }) as Promise<{ error: unknown }>;

export async function inviteOne(e: any): Promise<InviteResult> {
  const r = await sendInvite(e, { upsertInvite });
  if (r === "no-contact") toast.error("أضف جوال الموظف أو إيميله أولاً من نموذج الموظف.");
  else if (r === "failed") toast.error("تعذّر إنشاء رمز الدعوة، ما أُرسلت الرسالة. حاول مرة ثانية بعد دقائق.");
  else if (r === "copied") toast.success("نُسخت رسالة الدعوة، الصقها في واتساب.");
  refreshAccounts();
  return r;
}

const ago = (iso: string) => {
  const d = Math.floor((Date.now() - Date.parse(iso)) / 864e5);
  return d <= 0 ? "اليوم" : d === 1 ? "أمس" : `قبل ${d} يوم`;
};

/** Small status chip for the employees table. */
export function AppStatus({ a }: { a: Account | undefined }) {
  if (!a) return <span className="text-xs text-muted-foreground">—</span>;
  if (a.signed_up)
    return (
      <span className="inline-flex flex-col gap-0.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-st-green-soft px-2.5 py-0.5 text-xs font-semibold text-st-green">
          <UserCheck className="size-3.5" />
          مسجّل {a.via === "phone" ? "بالجوال" : "بالإيميل"}
          {a.push ? <BellRing className="size-3.5" aria-label="الإشعارات مفعّلة" /> : null}
        </span>
        {a.last_sign_in ? <span className="text-[11px] text-muted-foreground">آخر دخول {ago(a.last_sign_in)}</span> : null}
      </span>
    );
  if (a.invite_sent) {
    const expired = a.invite_expires && Date.parse(a.invite_expires) < Date.now();
    return (
      <span className="inline-flex flex-col gap-0.5">
        <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", expired ? "bg-st-red-soft text-st-red" : "bg-sand text-gold")}>
          <Send className="size-3.5" />
          {expired ? "انتهت الدعوة" : "دعوة مُرسلة"}
        </span>
        <span className="text-[11px] text-muted-foreground">{ago(a.invite_sent)}</span>
      </span>
    );
  }
  return <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">لم يُدعَ</span>;
}

/** Sequential invites: one tap per employee (WhatsApp needs a tap each time), progress kept on screen. */
export function InviteQueue() {
  const s = useStore();
  const acc = useAccounts();
  const [open, setOpen] = useState(false);
  const [br, setBr] = useState("");
  const [done, setDone] = useState<Record<string, InviteResult>>({});
  const pending = s.emps.filter(
    (e: any) =>
      e.status !== "inactive" && !isTestEmployee(e.name) && !acc?.get(e.id)?.signed_up && (!br || e.branch === br),
  );
  const sent = pending.filter((e: any) => done[e.id] === "whatsapp" || done[e.id] === "copied").length;
  const next = pending.find((e: any) => !done[e.id]);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} disabled={!acc}>
        <MessageCircle />
        دعوة الموظفين
      </Button>
      <Modal title="دعوة الموظفين للتطبيق" open={open} onClose={() => setOpen(false)} wide>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            اضغط «إرسال» لكل موظف: ينفتح واتساب برسالة بلغته فيها الرابط ورمز تسجيل خاص فيه (صالح 7 أيام). ارجع هنا وكمّل
            على اللي بعده.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Sel aria-label="الفرع" className="w-auto" value={br} onChange={(e) => setBr(e.target.value)} options={[["", "كل الفروع"], ...s.cfg.branches]} />
            <div className="flex-1">
              <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                <span>أُرسلت {sent} من {pending.length}</span>
                <span>لم يسجّلوا بعد: {pending.length}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pending.length ? (sent / pending.length) * 100 : 0}%` }} />
              </div>
            </div>
          </div>
          <div className="max-h-[55vh] space-y-2 overflow-y-auto pe-1">
            {pending.map((e: any) => {
              const a = acc?.get(e.id);
              const r = done[e.id];
              const isNext = next?.id === e.id;
              const contact = String(e.phone || "").replace(/\D/g, "").length >= 9 ? e.phone : e.email || "";
              return (
                <div
                  key={e.id}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border p-3 transition",
                    isNext ? "border-primary/40 bg-accent/40 shadow-soft" : "border-black/5 bg-background",
                    r && "opacity-60",
                  )}
                >
                  <span className="inline-flex size-9 items-center justify-center rounded-xl bg-accent font-bold text-primary">{e.name.charAt(0)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{e.name}</div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Smartphone className="size-3" />
                      <bdi dir="ltr">{contact || "بدون جوال أو إيميل"}</bdi> · {e.branch || e.cat}
                    </div>
                  </div>
                  <AppStatus a={a} />
                  {r === "whatsapp" || r === "copied" ? (
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-st-green">
                      <Check className="size-4" />
                      أُرسلت
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant={isNext ? "default" : "outline"}
                      disabled={!contact}
                      onClick={async () => {
                        const res = await inviteOne(e);
                        setDone((d) => ({ ...d, [e.id]: res }));
                      }}
                    >
                      <Send />
                      إرسال
                    </Button>
                  )}
                </div>
              );
            })}
            {!pending.length ? <p className="py-6 text-center text-sm text-muted-foreground">كل الموظفين سجّلوا في التطبيق 🎉</p> : null}
          </div>
        </div>
      </Modal>
    </>
  );
}

/** Dashboard card: how many employees use the app and get notifications. */
export function AppAdoption() {
  const s = useStore();
  const acc = useAccounts();
  // who accepted the privacy summary shown on first launch (recorded in app_consents)
  const [agreed, setAgreed] = useState<Set<string> | null>(null);
  useEffect(() => {
    (supabase.rpc as any)("hr_consents").then(({ data, error }: { data: { emp_id: string; kind: string }[] | null; error: unknown }) =>
      setAgreed(error ? null : new Set((data || []).filter((r) => r.kind === "privacy").map((r) => r.emp_id))),
    );
  }, []);
  if (!acc) return null;
  const emps = s.emps.filter((e: any) => e.status !== "inactive" && !isTestEmployee(e.name));
  const signed = emps.filter((e: any) => acc.get(e.id)?.signed_up).length;
  const push = emps.filter((e: any) => acc.get(e.id)?.push).length;
  const pct = emps.length ? Math.round((signed / emps.length) * 100) : 0;
  return (
    <div className="card-soft mt-4 flex flex-wrap items-center gap-4">
      <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
        <Smartphone className="size-5" />
      </span>
      <div className="min-w-48 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold tabular-nums text-primary">{signed}</span>
          <span className="text-sm text-muted-foreground">من {emps.length} موظف سجّلوا في التطبيق</span>
          <span className="ms-auto text-xs text-muted-foreground">
            <BellRing className="me-1 inline size-3.5" />
            {push} فعّلوا الإشعارات
          </span>
        </div>
        {agreed ? (
          <div className="mt-1 text-xs text-muted-foreground">
            {emps.filter((e: any) => agreed.has(e.id)).length} وافقوا على ملخص الخصوصية
          </div>
        ) : null}
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-gradient-to-l from-primary to-[#5e8b4e] transition-all duration-700" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <InviteQueue />
    </div>
  );
}
