import { createContext, useContext, useId, type ComponentType, type ReactNode, type SelectHTMLAttributes, type InputHTMLAttributes } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { t12 } from "@/lib/engine";

export function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const t = size === "lg" ? "text-5xl" : size === "sm" ? "text-xl" : "text-2xl";
  const bar = size === "lg" ? "h-2" : "h-1.5";
  return (
    <span dir="ltr" className="inline-flex flex-col items-center leading-none">
      <span className={cn(t, "font-semibold lowercase tracking-[0.35em] ps-[0.35em] text-current")}>ove</span>
      <span className={cn(bar, "mt-1 w-full rounded-full bg-sage")} />
    </span>
  );
}

const TAG: Record<string, string> = {
  "t-r": "bg-st-red-soft text-st-red",
  "t-o": "bg-st-orange-soft text-st-orange",
  "t-y": "bg-st-yellow-soft text-st-yellow",
  "t-g": "bg-st-green-soft text-st-green",
  "t-m": "bg-muted text-muted-foreground",
};
export function Tag({ c = "t-m", children }: { c?: string; children: ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", TAG[c] || TAG["t-m"])}>{children}</span>;
}

export function Card({ title, children, warn, className, action }: { title?: ReactNode; children: ReactNode; warn?: boolean; className?: string; action?: ReactNode }) {
  return (
    <section className={cn("card-soft", warn && "border-warn bg-warn-soft", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h3 className="text-base font-bold text-primary">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export type Tone = "forest" | "green" | "gold" | "red" | "blue";
const TONE: Record<Tone, { chip: string; num: string }> = {
  forest: { chip: "bg-primary text-primary-foreground", num: "text-primary" },
  green: { chip: "bg-st-green-soft text-st-green", num: "text-st-green" },
  gold: { chip: "bg-sand text-gold", num: "text-gold" },
  red: { chip: "bg-st-red-soft text-st-red", num: "text-st-red" },
  blue: { chip: "bg-[#e2ebef] text-[#3a5a6e]", num: "text-[#3a5a6e]" },
};
export function Kpi({ n, label, icon: Icon, tone = "forest", hint }: { n: ReactNode; label: string; icon?: ComponentType<{ className?: string }>; tone?: Tone; hint?: ReactNode }) {
  const t = TONE[tone];
  return (
    <div className="group relative overflow-hidden rounded-3xl border border-black/5 bg-card p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift">
      {Icon && (
        <div className={cn("mb-3 inline-flex size-10 items-center justify-center rounded-2xl", t.chip)}>
          <Icon className="size-5" />
        </div>
      )}
      <div className={cn("text-3xl font-bold tabular-nums leading-none", Icon ? t.num : "text-primary")}>{n}</div>
      <div className="mt-1.5 text-xs text-muted-foreground">{label}</div>
      {hint && <div className="mt-2 text-[11px] text-muted-foreground/80">{hint}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="py-8 text-center text-sm text-muted-foreground">{children}</div>;
}
export function Note({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{children}</p>;
}

export function Rng({ a, b }: { a?: string; b?: string }) {
  if (!a || !b) return <>—</>;
  return <bdi dir="rtl" className="whitespace-nowrap">{t12(a)} ← {t12(b)}</bdi>;
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className={cn("max-h-[92vh] overflow-y-auto rounded-2xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
        <DialogHeader><DialogTitle className="text-start text-primary">{title}</DialogTitle></DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

const FieldLabelContext = createContext<string | undefined>(undefined);
export function F({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  const labelId = useId();
  return (
    <FieldLabelContext.Provider value={labelId}>
    <label className={cn("flex flex-col gap-1 text-sm", wide && "sm:col-span-2")}>
      <span id={labelId} className="text-muted-foreground">{label}</span>
      {children}
    </label>
    </FieldLabelContext.Provider>
  );
}
export function Inp(p: InputHTMLAttributes<HTMLInputElement>) {
  const labelId = useContext(FieldLabelContext);
  return <input {...p} aria-labelledby={p['aria-labelledby'] ?? (p['aria-label'] ? undefined : labelId)} className={cn("field", p.className)} />;
}
export function Sel({ options, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { options: (string | [string, string])[] }) {
  const labelId = useContext(FieldLabelContext);
  return (
    <select {...p} aria-labelledby={p['aria-labelledby'] ?? (p['aria-label'] ? undefined : labelId)} className={cn("field", p.className)}>
      {options.map((o) => { const v = Array.isArray(o) ? o[0] : o; const l = Array.isArray(o) ? o[1] : o; return <option key={v} value={v}>{l}</option>; })}
    </select>
  );
}
export function Grid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>;
}
export function Bar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}
export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-6 animate-in fade-in slide-in-from-bottom-1 duration-300">
      <span className="mb-2 block h-1.5 w-8 rounded-full bg-olive" />
      <h1 className="text-2xl font-bold tracking-tight text-primary md:text-[1.75rem]">{children}</h1>
      {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function downloadFile(name: string, data: BlobPart, mime: string) {
  const b = new Blob([data], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(b); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
