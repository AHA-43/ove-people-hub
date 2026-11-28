import { useState } from "react";
import { CheckCircle2, Inbox as InboxIcon } from "lucide-react";
import { PageTitle } from "../ui";
import { cn } from "@/lib/utils";
import { AdvanceRequests } from "./advance-requests";
import { PendingDocs } from "./docs-archive";
import { LetterRequests, OtherRequests, PermissionRequests, PunchRequests } from "./emp-requests";
import { LeaveRequests } from "./leave-requests";
import { usePending } from "./pending-banner";
import { SwapRequests } from "./swap-requests";
import { IbanRequests, ObjectionRequests, Suggestions } from "./voice-requests";

type Kind = "all" | "punch" | "leave" | "perm" | "adv" | "letter" | "swap" | "docs" | "other" | "obj" | "iban" | "sug";
const KINDS: { k: Kind; label: string }[] = [
  { k: "all", label: "الكل" },
  { k: "punch", label: "بصمة يدوية" },
  { k: "leave", label: "إجازات" },
  { k: "perm", label: "استئذان" },
  { k: "adv", label: "سلف" },
  { k: "letter", label: "خطابات" },
  { k: "swap", label: "تبديل دوام" },
  { k: "docs", label: "مستندات" },
  { k: "other", label: "أخرى" },
  { k: "obj", label: "اعتراضات" },
  { k: "iban", label: "آيبان" },
  { k: "sug", label: "اقتراحات" },
];

/** Every request waiting for the owner, in one place. On a phone each request is a card with large approve / reject buttons. */
export function Inbox() {
  const n = usePending();
  const [k, setK] = useState<Kind>("all");
  const count: Record<Kind, number> = { all: 0, punch: n.punch, leave: n.leave, perm: n.perm, adv: n.adv, letter: n.letter, swap: n.swap, docs: n.docs, other: n.other, obj: n.obj, iban: n.iban, sug: n.sug };
  count.all = count.punch + count.leave + count.perm + count.adv + count.letter + count.swap + count.docs + count.other + count.obj + count.iban + count.sug;
  const show = (x: Kind) => k === "all" || k === x;
  return (
    <>
      <PageTitle sub="كل طلبات الموظفين من التطبيق بانتظار قرارك. الموظف يوصله إشعار بالقرار مباشرة.">الطلبات</PageTitle>
      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0" role="tablist" aria-label="نوع الطلب">
        {KINDS.filter((x) => x.k === "all" || count[x.k] > 0 || k === x.k).map((x) => (
          <button
            key={x.k}
            role="tab"
            aria-selected={k === x.k}
            onClick={() => setK(x.k)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
              k === x.k ? "border-primary bg-primary text-primary-foreground shadow-glow" : "border-black/10 bg-card text-foreground hover:bg-accent",
            )}
          >
            {x.label}
            {count[x.k] ? <span className={cn("rounded-full px-1.5 text-[11px] font-bold", k === x.k ? "bg-white/20" : "bg-gold text-white")}>{count[x.k]}</span> : null}
          </button>
        ))}
      </div>
      {count.all === 0 ? (
        <div className="card-soft flex flex-col items-center gap-2 py-12 text-center">
          <CheckCircle2 className="size-10 text-st-green" />
          <div className="text-lg font-bold text-primary">ما فيه طلبات بانتظارك</div>
          <div className="text-sm text-muted-foreground">أول ما يرسل موظف طلب، يظهر هنا ويوصلك إشعار لو فعّلت إشعارات الجوال من الرئيسية.</div>
        </div>
      ) : null}
      {show("punch") ? <PunchRequests /> : null}
      {show("leave") ? <LeaveRequests /> : null}
      {show("perm") ? <PermissionRequests /> : null}
      {show("adv") ? <AdvanceRequests /> : null}
      {show("letter") ? <LetterRequests /> : null}
      {show("swap") ? <SwapRequests /> : null}
      {show("other") ? <OtherRequests /> : null}
      {show("obj") ? <ObjectionRequests /> : null}
      {show("iban") ? <IbanRequests /> : null}
      {show("sug") ? <Suggestions /> : null}
      {show("docs") ? <PendingDocs /> : null}
      <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
        <InboxIcon className="size-3.5" />
        السجل الكامل للإجازات والأرصدة في صفحة «الإجازات والسلف».
      </p>
    </>
  );
}
