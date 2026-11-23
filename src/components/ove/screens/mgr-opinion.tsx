import { MinusCircle, ThumbsDown, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/utils";

export type MgrFields = { mgr_opinion?: "support" | "oppose" | "neutral" | null; mgr_note?: string | null; mgr_name?: string | null };
export const MGR_COLS = "mgr_opinion,mgr_note,mgr_name";

const UI = {
  support: { t: "يؤيد", c: "bg-st-green-soft text-st-green", I: ThumbsUp },
  oppose: { t: "لا يؤيد", c: "bg-st-red-soft text-st-red", I: ThumbsDown },
  neutral: { t: "محايد", c: "bg-muted text-muted-foreground", I: MinusCircle },
} as const;

/** The branch manager's opinion on a pending request (written from the employee app). */
export function MgrOpinion({ r }: { r: MgrFields }) {
  if (!r.mgr_opinion) return <span className="text-xs text-muted-foreground">—</span>;
  const u = UI[r.mgr_opinion];
  return (
    <span className="inline-flex max-w-56 flex-col gap-0.5">
      <span className={cn("inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", u.c)}>
        <u.I className="size-3.5" />
        {r.mgr_name ? `${r.mgr_name}: ` : ""}
        {u.t}
      </span>
      {r.mgr_note ? <span className="whitespace-normal text-xs text-muted-foreground">«{r.mgr_note}»</span> : null}
    </span>
  );
}
