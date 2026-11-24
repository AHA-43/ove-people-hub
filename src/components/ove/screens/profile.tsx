/* eslint-disable @typescript-eslint/no-explicit-any -- the shared HR store is untyped (engine port) */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { CalendarClock, FileText, Fingerprint, MessageCircle, Package, Pencil, Phone, Search, ShieldCheck, Wallet, History, Plane } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { DAYS, TODAY, cstat, dstat, fmtM, monthRows, needsHC, needsIQ } from "@/lib/engine";
import { useStore } from "@/lib/store";
import { Rng, Tag } from "../ui";
import { EmployeeDocs } from "./docs-archive";
import { openAssets, type Asset } from "./custody";

// ---- opening the profile from anywhere ------------------------------------------------------------
const EVT = "ove:profile";
export const openProfile = (id: string) => window.dispatchEvent(new CustomEvent(EVT, { detail: id }));

const money = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
type Bal = { emp_id: string; balance: number | null; accrued: number | null; used: number | null; pending: number | null };

function Block({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-black/5 bg-card p-4 shadow-soft">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-primary">
        <Icon className="size-4" />
        {title}
      </h3>
      {children}
    </section>
  );
}
const Row = ({ k, v }: { k: string; v: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-3 py-1 text-sm">
    <span className="text-muted-foreground">{k}</span>
    <span className="text-end font-medium">{v}</span>
  </div>
);

/** One employee, everything in one place: today's month, shift, documents, contract, leave, pay, custody, activity. */
function Profile({ e }: { e: any }) {
  const s = useStore();
  const nav = useNavigate();
  const [bal, setBal] = useState<Bal | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  useEffect(() => {
    (supabase.rpc as any)("hr_leave_balances")
      .then(({ data }: { data: Bal[] | null }) => setBal((data || []).find((b) => b.emp_id === e.id) || null))
      .catch(() => {});
    openAssets().then((a) => setAssets(a.filter((x) => x.emp_id === e.id)));
  }, [e.id]);
  const month = useMemo(() => {
    const x = { days: 0, late: 0, mins: 0, absent: 0 };
    for (const r of monthRows(TODAY.slice(0, 7)) as any[]) {
      if (r.e.id !== e.id) continue;
      if (r.absent) {
        if (r.needs) x.absent++;
      } else {
        x.days++;
        if (r.over > 0 && !(r.appr && r.appr.late)) {
          x.late++;
          x.mins += r.over;
        }
      }
    }
    return x;
  }, [e.id, s]); // eslint-disable-line react-hooks/exhaustive-deps
  const leaves = (s.leaves as any[]).filter((l) => l.emp === e.id).sort((a, b) => (a.from < b.from ? 1 : -1)).slice(0, 4);
  const log = (s.log as any[]).filter((l) => String(l.d || "").includes(e.name)).slice(-8).reverse();
  const gross = [e.salary, e.housing, e.transport, e.otherAllow].reduce((t: number, v: any) => t + (+v || 0), 0);
  const phone = String(e.phone || "").replace(/[^\d+]/g, "");
  const wa = phone.replace(/^\+/, "").replace(/^0/, "966");
  return (
    <div className="space-y-3 pb-6">
      <div className="hero-forest rounded-2xl p-4 text-white">
        <div className="text-xl font-bold">{e.name}</div>
        <div className="text-sm text-white/75">
          {[e.position, e.branch || e.cat, e.nat].filter(Boolean).join(" · ")}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {phone ? (
            <>
              <a href={`tel:${phone}`} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-sm"><Phone className="size-4" />اتصال</a>
              <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-sm"><MessageCircle className="size-4" />واتساب</a>
            </>
          ) : null}
          <button onClick={() => nav({ to: "/employees", search: { edit: e.id } as any })} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-primary"><Pencil className="size-4" />تعديل البيانات</button>
        </div>
      </div>
      <div className="text-xs font-semibold text-muted-foreground">هذا الشهر</div>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          [month.days, "يوم حضور"],
          [month.late, month.late ? `تأخير · ${fmtM(month.mins)}` : "تأخير"],
          [month.absent, "بدون سجل"],
        ].map(([n, l]) => (
          <div key={String(l)} className="rounded-2xl border border-black/5 bg-card p-3 shadow-soft">
            <div className="text-xl font-bold tabular-nums text-primary">{n as ReactNode}</div>
            <div className="text-[11px] text-muted-foreground">{l as string}</div>
          </div>
        ))}
      </div>
      <Block icon={Fingerprint} title="الدوام">
        <Row k="الوقت" v={<Rng a={e.shiftIn} b={e.shiftOut} />} />
        <Row k="الراحة الأسبوعية" v={e.restDay !== "" && e.restDay != null ? DAYS[+e.restDay] : "—"} />
        <Row k="فترة السماح" v={`${e.grace || s.cfg.grace || 0} د`} />
      </Block>
      <Block icon={ShieldCheck} title="الوثائق والعقد">
        {needsHC(e) ? <Row k="الشهادة الصحية" v={<Tag c={dstat(e.hcEnd).c}>{dstat(e.hcEnd).t}</Tag>} /> : null}
        {needsIQ(e) ? <Row k="الإقامة" v={<Tag c={dstat(e.iqEnd).c}>{dstat(e.iqEnd).t}</Tag>} /> : null}
        <Row k="العقد" v={<Tag c={cstat(e).c}>{cstat(e).t}</Tag>} />
        <Row k="المدة" v={`${e.start || "—"} ← ${e.end || "—"}`} />
        <div className="mt-2"><EmployeeDocs e={e} /></div>
      </Block>
      <Block icon={Plane} title="الإجازات">
        <Row k="الرصيد الحالي" v={bal?.balance != null ? `${bal.balance} يوم` : "—"} />
        {bal?.pending ? <Row k="بانتظار الموافقة" v={`${bal.pending} يوم`} /> : null}
        {leaves.length ? leaves.map((l) => <Row key={l.id} k={l.type} v={`${l.from} ← ${l.to} (${l.days})`} />) : <p className="text-sm text-muted-foreground">ما فيه إجازات مسجلة.</p>}
      </Block>
      <Block icon={Wallet} title="الراتب">
        <Row k="الإجمالي" v={gross ? `${money(gross)} ريال` : "غير مسجل"} />
        {gross ? <Row k="الأساسي · السكن · النقل" v={`${money(+e.salary || 0)} · ${money(+e.housing || 0)} · ${money(+e.transport || 0)}`} /> : null}
        <Row k="الآيبان" v={e.iban ? `•••• ${String(e.iban).replace(/\s/g, "").slice(-4)}` : "غير مسجل"} />
      </Block>
      {assets.length ? (
        <Block icon={Package} title={`العُهد (${assets.length})`}>
          {assets.map((a) => <Row key={a.id} k={a.name} v={a.given_on} />)}
        </Block>
      ) : null}
      <Block icon={History} title="آخر النشاط">
        {log.length ? log.map((l, i) => <Row key={i} k={l.a} v={<span className="text-xs text-muted-foreground">{String(l.t || "").slice(0, 10)}</span>} />) : <p className="text-sm text-muted-foreground">ما فيه نشاط مسجل.</p>}
      </Block>
    </div>
  );
}

/** Mounted once in the layout: shows the profile panel when openProfile(id) is called from any page. */
export function ProfileHost() {
  const s = useStore();
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const on = (ev: Event) => setId((ev as CustomEvent<string>).detail);
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);
  // Mounted in the layout, so it can render before the data is loaded.
  const e = id && s ? ((s.emps || []) as any[]).find((x) => x.id === id) : null;
  return (
    <Sheet open={!!e} onOpenChange={(o) => !o && setId(null)}>
      <SheetContent side="left" dir="rtl" className="w-full overflow-y-auto bg-background p-4 sm:max-w-md">
        <SheetHeader className="p-0 pb-2 ps-10"><SheetTitle className="text-start text-primary">ملف الموظف</SheetTitle></SheetHeader>
        {e ? <Profile key={e.id} e={e} /> : null}
      </SheetContent>
    </Sheet>
  );
}

// ---- quick search (Ctrl / ⌘ + K, or the search button) ---------------------------------------------
const PAGES: { to: string; label: string }[] = [
  { to: "/inbox", label: "الطلبات" },
  { to: "/employees", label: "الموظفون" },
  { to: "/schedule", label: "الجدول" },
  { to: "/attendance", label: "الحضور" },
  { to: "/payroll", label: "الرواتب" },
  { to: "/leave", label: "الإجازات والسلف" },
  { to: "/insights", label: "لوحة المؤشرات" },
  { to: "/ratings", label: "تقييم الأداء" },
  { to: "/app-punch", label: "بصمة التطبيق" },
  { to: "/contracts", label: "العقود" },
  { to: "/custody", label: "العُهد" },
  { to: "/announcements", label: "الإعلانات" },
  { to: "/data", label: "البيانات والإعدادات" },
];
export const openSearch = () => window.dispatchEvent(new Event("ove:search"));

export function SearchPalette() {
  const s = useStore();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const on = () => setOpen(true);
    window.addEventListener("keydown", key);
    window.addEventListener("ove:search", on);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("ove:search", on);
    };
  }, []);
  const emps = ((s?.emps || []) as any[]).filter((e) => e.status !== "inactive");
  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <div dir="rtl">
        <CommandInput placeholder="ابحث عن موظف أو صفحة…" />
        <CommandList>
          <CommandEmpty>ما فيه نتائج.</CommandEmpty>
          <CommandGroup heading="الموظفون">
            {emps.map((e) => (
              <CommandItem key={e.id} value={`${e.name} ${e.branch || ""} ${e.code || ""} ${e.phone || ""}`} onSelect={() => { setOpen(false); openProfile(e.id); }}>
                <FileText className="size-4 opacity-60" />
                <span className="flex-1">{e.name}</span>
                <span className="text-xs text-muted-foreground">{e.branch || e.cat}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="الصفحات">
            {PAGES.map((p) => (
              <CommandItem key={p.to} value={p.label} onSelect={() => { setOpen(false); nav({ to: p.to as any }); }}>
                <CalendarClock className="size-4 opacity-60" />
                {p.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </div>
    </CommandDialog>
  );
}

/** Search button for the headers. */
export function SearchButton({ className }: { className?: string }) {
  return (
    <Button variant="ghost" size="sm" onClick={openSearch} className={className} aria-label="بحث">
      <Search className="size-4" />
      <span className="hidden md:inline">بحث</span>
      <kbd className="ms-auto hidden rounded bg-white/10 px-1.5 text-[10px] md:inline">Ctrl K</kbd>
    </Button>
  );
}
