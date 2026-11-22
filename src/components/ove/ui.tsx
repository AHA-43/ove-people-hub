import { createContext, useContext, useId, type ReactNode, type SelectHTMLAttributes, type InputHTMLAttributes } from "react";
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
          {title && <h3 className="text-base font-semibold text-primary">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Kpi({ n, label }: { n: ReactNode; label: string }) {
  return (
    <div className="rounded-2xl bg-card border p-4">
      <div className="text-2xl font-bold text-primary">{n}</div>
      <div className="text-xs text-muted-foreground mt-1">{label}</div>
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
    <div className="mb-4">
      <h1 className="text-xl font-bold text-primary">{children}</h1>
      {sub && <p className="text-sm text-muted-foreground mt-1">{sub}</p>}
    </div>
  );
}

export function downloadFile(name: string, data: BlobPart, mime: string) {
  const b = new Blob([data], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(b); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
