/* eslint-disable @typescript-eslint/no-explicit-any -- untyped table from the employee-app SQL (020) */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Laptop, Key, Shirt, Smartphone, CreditCard, Wrench, Package, Plus, Undo2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { TODAY } from "@/lib/engine";
import { useStore } from "@/lib/store";
import { F, Grid, Inp, PageTitle, Sel, Tag } from "../ui";
import { cn } from "@/lib/utils";

export type Asset = {
  id: string;
  emp_id: string;
  kind: string;
  name: string;
  serial: string;
  value: number | null;
  given_on: string;
  returned_on: string | null;
  note: string;
};
const table = () => (supabase.from as any)("emp_assets");
export const KINDS: [string, string][] = [
  ["phone", "جوال"],
  ["laptop", "لابتوب"],
  ["keys", "مفاتيح"],
  ["uniform", "يونيفورم"],
  ["card", "بطاقة"],
  ["tool", "أداة / جهاز"],
  ["other", "أخرى"],
];
const ICON: Record<string, typeof Package> = { phone: Smartphone, laptop: Laptop, keys: Key, uniform: Shirt, card: CreditCard, tool: Wrench, other: Package };

/** Open custody items per employee (used by the end-of-service clearance). */
export async function openAssets(): Promise<Asset[]> {
  const { data, error } = await table().select("*").is("returned_on", null);
  return error ? [] : data || [];
}

/** Custody (العُهد): company items handed to employees; the employee sees them in the app. */
export function Custody() {
  const s = useStore();
  const emps = useMemo(() => s.emps.filter((e: any) => e.status !== "inactive"), [s.emps]);
  const nameOf = (id: string) => s.emps.find((e: any) => e.id === id)?.name ?? id;
  const [rows, setRows] = useState<Asset[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState<"open" | "all">("open");
  const [q, setQ] = useState("");
  const blank = { emp_id: "", kind: "keys", name: "", serial: "", value: "", given_on: TODAY, note: "" };
  const [f, setF] = useState(blank);

  const load = useCallback(async () => {
    const { data, error } = await table().select("*").order("given_on", { ascending: false }).limit(1000);
    if (error) setMissing(true);
    else setRows(data || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function add(ev: React.FormEvent) {
    ev.preventDefault();
    if (!f.emp_id || !f.name.trim()) return;
    setBusy(true);
    const { error } = await table().insert({
      emp_id: f.emp_id,
      kind: f.kind,
      name: f.name.trim().slice(0, 120),
      serial: f.serial.trim().slice(0, 120),
      value: f.value ? Number(f.value) : null,
      given_on: f.given_on || TODAY,
      note: f.note.trim().slice(0, 300),
    });
    setBusy(false);
    if (error) return void toast.error("تعذّر حفظ العهدة");
    toast.success("سُجّلت العهدة وتظهر للموظف في التطبيق.");
    setF({ ...blank, emp_id: f.emp_id });
    load();
  }
  async function setReturned(a: Asset, on: string | null) {
    const { error } = await table().update({ returned_on: on }).eq("id", a.id);
    if (error) toast.error("تعذّر الحفظ");
    load();
  }
  async function remove(a: Asset) {
    if (!window.confirm(`حذف «${a.name}» من سجل العُهد نهائياً؟`)) return;
    const { error } = await table().delete().eq("id", a.id);
    if (error) toast.error("تعذّر الحذف");
    load();
  }

  const list = (rows || [])
    .filter((a) => show === "all" || !a.returned_on)
    .filter((a) => !q || nameOf(a.emp_id).includes(q) || a.name.includes(q) || a.serial.includes(q));
  const groups = new Map<string, Asset[]>();
  for (const a of list) groups.set(a.emp_id, [...(groups.get(a.emp_id) || []), a]);
  const openCount = (rows || []).filter((a) => !a.returned_on).length;

  return (
    <>
      <PageTitle sub="أغراض الشركة اللي استلمها الموظف. تظهر له في التطبيق، وتُراجَع في المخالصة عند نهاية الخدمة.">العُهد</PageTitle>
      {missing ? (
        <div className="card-soft text-sm text-muted-foreground">ميزة العُهد تحتاج تحديث قاعدة البيانات أولاً.</div>
      ) : (
        <>
          <form onSubmit={add} className="card-soft mb-6 space-y-4">
            <h2 className="flex items-center gap-2 font-bold text-primary">
              <Package className="size-5 text-gold" />
              تسليم عهدة
            </h2>
            <Grid>
              <F label="الموظف">
                <Sel required value={f.emp_id} onChange={(e) => setF({ ...f, emp_id: e.target.value })} options={[["", "اختر الموظف"], ...emps.map((e: any) => [e.id, e.name] as [string, string])]} />
              </F>
              <F label="النوع">
                <Sel value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} options={KINDS} />
              </F>
              <F label="الوصف">
                <Inp required maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="مثال: مفتاح فرع الروضة" />
              </F>
              <F label="الرقم التسلسلي (اختياري)">
                <Inp maxLength={120} value={f.serial} onChange={(e) => setF({ ...f, serial: e.target.value })} dir="ltr" />
              </F>
              <F label="تاريخ التسليم">
                <Inp type="date" value={f.given_on} onChange={(e) => setF({ ...f, given_on: e.target.value })} />
              </F>
              <F label="القيمة التقديرية بالريال (اختياري)">
                <Inp type="number" min={0} step="0.01" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} />
              </F>
              <F label="ملاحظة" wide>
                <Inp maxLength={300} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
              </F>
            </Grid>
            <div className="flex justify-end">
              <Button type="submit" disabled={busy || !f.emp_id || !f.name.trim()} className="shadow-glow">
                <Plus />
                {busy ? "جاري الحفظ…" : "تسليم العهدة"}
              </Button>
            </div>
          </form>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full bg-muted p-1 text-sm">
              {(
                [
                  ["open", `بعهدة الموظفين (${openCount})`],
                  ["all", "الكل مع المسترجعة"],
                ] as const
              ).map(([k, l]) => (
                <button key={k} type="button" onClick={() => setShow(k)} className={cn("rounded-full px-3 py-1.5", show === k && "bg-card font-bold text-primary shadow-soft")}>
                  {l}
                </button>
              ))}
            </div>
            <input className="field ms-auto max-w-xs" placeholder="بحث بالاسم أو الغرض أو الرقم…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="بحث" />
          </div>

          {!rows ? null : !groups.size ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{rows.length ? "لا نتائج." : "لا توجد عُهد مسجّلة بعد."}</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {[...groups.entries()].map(([emp, items]) => (
                <section key={emp} className="card-soft">
                  <h3 className="mb-3 flex items-center justify-between font-bold">
                    {nameOf(emp)}
                    <Tag c={items.some((a) => !a.returned_on) ? "t-y" : "t-g"}>{items.filter((a) => !a.returned_on).length} بعهدته</Tag>
                  </h3>
                  <ul className="divide-y divide-black/5">
                    {items.map((a) => {
                      const I = ICON[a.kind] || Package;
                      return (
                        <li key={a.id} className={cn("flex items-center gap-3 py-2.5", a.returned_on && "opacity-60")}>
                          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                            <I className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1 text-sm">
                            <div className="font-medium">{a.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {a.serial ? <><bdi dir="ltr">{a.serial}</bdi> · </> : null}
                              استلم {a.given_on}
                              {a.returned_on ? ` · أُرجعت ${a.returned_on}` : ""}
                              {a.value ? ` · ${a.value} ريال` : ""}
                            </div>
                          </div>
                          {a.returned_on ? (
                            <Button size="sm" variant="ghost" onClick={() => setReturned(a, null)} title="إلغاء الإرجاع">
                              تراجع
                            </Button>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => setReturned(a, TODAY)}>
                              <Undo2 />
                              استُرجعت
                            </Button>
                          )}
                          <Button size="icon" variant="ghost" aria-label="حذف" title="حذف" onClick={() => remove(a)}>
                            <Trash2 />
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
