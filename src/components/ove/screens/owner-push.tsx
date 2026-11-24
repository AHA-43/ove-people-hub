import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

/** Same server key as the employee app (public half; the private half lives only in the Cloudflare Worker). */
const VAPID_PUBLIC = "BC57R-_yedDFbbJ2bPDugf5o0p_vLCLVG0jMMcVK_RbsFfpQtKhrdVO3gvJwxTXRU0dDGGXVKXb2jHmeUXdYY2w";
type State = "unsupported" | "install" | "off" | "denied" | "on";

const bytes = (b64u: string) => {
  const s = atob(b64u.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64u.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

async function current(): Promise<State> {
  if (typeof window === "undefined") return "unsupported";
  if (isIOS() && !standalone()) return "install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration("/owner-sw.js").catch(() => undefined);
  const sub = await reg?.pushManager.getSubscription().catch(() => null);
  return sub && Notification.permission === "granted" ? "on" : "off";
}

/** Owner alerts on this phone: new requests from the app, absences, and the 10:00 summary. */
export function OwnerPush() {
  const [st, setSt] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    current().then(setSt).catch(() => setSt("unsupported"));
  }, []);
  if (!st || st === "on" || st === "unsupported") return null;

  async function enable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.register("/owner-sw.js");
      await navigator.serviceWorker.ready;
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setSt(perm === "denied" ? "denied" : "off");
        return;
      }
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(VAPID_PUBLIC) }));
      const j = sub.toJSON();
      const { error } = await (supabase.rpc as any)("save_web_push", { p_endpoint: j.endpoint, p_p256dh: j.keys?.["p256dh"], p_auth: j.keys?.["auth"], p_lang: "ar", p_ua: navigator.userAgent.slice(0, 200) }); // eslint-disable-line @typescript-eslint/no-explicit-any
      if (error) throw error;
      setSt("on");
      toast.success("تم. بيوصلك إشعار مع كل طلب جديد، وتنبيه الغياب، وملخص الساعة 10 الصبح.");
    } catch {
      toast.error("تعذّر تفعيل الإشعارات على هذا الجهاز");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-black/5 bg-card px-4 py-3 shadow-soft">
      <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <BellRing className="size-5" />
      </span>
      <div className="min-w-56 flex-1">
        <div className="font-semibold text-primary">إشعارات على جوالك</div>
        <div className="text-xs text-muted-foreground">
          {st === "install"
            ? "في الآيفون: افتح الموقع من Safari، ثم مشاركة ← «إضافة إلى الشاشة الرئيسية»، وافتحه من الأيقونة وفعّل من هنا."
            : st === "denied"
              ? "الإشعارات مرفوضة لهذا الموقع. فعّلها من إعدادات المتصفح ثم ارجع هنا."
              : "يوصلك إشعار مع كل طلب جديد (إجازة، سلفة، بصمة يدوية…)، وتنبيه لو موظف ما بصم، وملخص الحضور الساعة 10 الصبح."}
        </div>
      </div>
      {st === "off" ? (
        <Button disabled={busy} onClick={enable} className="w-full sm:w-auto">
          {busy ? "جاري التفعيل…" : "فعّل الإشعارات"}
        </Button>
      ) : null}
    </div>
  );
}
