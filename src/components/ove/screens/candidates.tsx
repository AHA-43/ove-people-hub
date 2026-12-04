/* eslint-disable @typescript-eslint/no-explicit-any -- the candidates table comes from SQL outside the generated types */
import { useCallback, useEffect, useMemo, useState } from "react";
import { MessageCircle, Phone, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Bar, Card, F, Grid, Inp, Modal, PageTitle, Sel, Tag } from "../ui";
import { cn } from "@/lib/utils";

type Cand = {
  id: string;
  name: string;
  phone: string;
  position: string;
  branch: string;
  nationality: string;
  age: number | null;
  experience_years: number | null;
  expected_salary: number | null;
  source: string;
  status: Status;
  s_exp: number | null;
  s_comm: number | null;
  s_look: number | null;
  s_skill: number | null;
  s_att: number | null;
  interview_date: string | null;
  link: string;
  notes: string;
  created_at: string;
};
type Status = "new" | "interview" | "offer" | "hired" | "hold" | "rejected";
const T = () => (supabase.from as any)("candidates");

const STATUS: Record<Status, { label: string; c: string }> = {
  new: { label: "جديد", c: "t-m" },
  interview: { label: "مقابلة", c: "t-y" },
  offer: { label: "عرض وظيفي", c: "t-o" },
  hired: { label: "تم تعيينه", c: "t-g" },
  hold: { label: "معلّق", c: "t-m" },
  rejected: { label: "مرفوض", c: "t-r" },
};
const SCORES: [keyof Cand, string, number][] = [
  ["s_exp", "الخبرة", 25],
  ["s_skill", "المهارة", 25],
  ["s_comm", "التواصل", 20],
  ["s_att", "الانضباط والالتزام", 20],
  ["s_look", "المظهر", 10],
];

/** 0-100 weighted score over the ratings given so far; null when nothing is rated yet. */
export function scoreOf(
  c: Pick<Cand, "s_exp" | "s_comm" | "s_look" | "s_skill" | "s_att">,
): number | null {
  let sum = 0,
    w = 0;
  for (const [k, , wt] of SCORES) {
    const v = (c as any)[k] as number | null;
    if (v) {
      sum += (v / 5) * wt;
      w += wt;
    }
  }
  return w ? Math.round((sum / w) * 100) : null;
}
const grade = (n: number | null) =>
  n == null
    ? { t: "غير مقيَّم", c: "t-m" }
    : n >= 80
      ? { t: "ممتاز", c: "t-g" }
      : n >= 65
        ? { t: "جيد", c: "t-y" }
        : n >= 50
          ? { t: "مقبول", c: "t-o" }
          : { t: "ضعيف", c: "t-r" };
const waLink = (p: string) => {
  const d = p.replace(/\D/g, "");
  const n =
    d.startsWith("05") && d.length === 10
      ? "966" + d.slice(1)
      : d.startsWith("5") && d.length === 9
        ? "966" + d
        : d.startsWith("00")
          ? d.slice(2)
          : d;
  return `https://wa.me/${n}`;
};
const EMPTY: Partial<Cand> = {
  name: "",
  phone: "",
  position: "",
  branch: "",
  nationality: "",
  source: "",
  status: "new",
  notes: "",
  link: "",
};

export function Candidates() {
  const [rows, setRows] = useState<Cand[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [edit, setEdit] = useState<Partial<Cand> | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "active" | Status>("active");
  const [position, setPosition] = useState("");
  const [sort, setSort] = useState<"best" | "worst" | "new" | "salary" | "exp">("best");

  const load = useCallback(async () => {
    const { data, error } = await T().select("*").order("created_at", { ascending: false });
    if (error) return setMissing(true);
    setRows(data || []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const positions = useMemo(
    () => Array.from(new Set((rows || []).map((r) => r.position).filter(Boolean))).sort(),
    [rows],
  );
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = (rows || []).filter(
      (r) =>
        (status === "all"
          ? true
          : status === "active"
            ? !["rejected", "hired"].includes(r.status)
            : r.status === status) &&
        (!position || r.position === position) &&
        (!t ||
          [r.name, r.phone, r.position, r.nationality, r.notes].some((x) =>
            (x || "").toLowerCase().includes(t),
          )),
    );
    const sc = (r: Cand) => scoreOf(r);
    const by: Record<string, (a: Cand, b: Cand) => number> = {
      best: (a, b) => (sc(b) ?? -1) - (sc(a) ?? -1),
      worst: (a, b) => (sc(a) ?? 101) - (sc(b) ?? 101),
      new: (a, b) => b.created_at.localeCompare(a.created_at),
      salary: (a, b) => (a.expected_salary ?? 1e9) - (b.expected_salary ?? 1e9),
      exp: (a, b) => (b.experience_years ?? -1) - (a.experience_years ?? -1),
    };
    return [...list].sort(by[sort]);
  }, [rows, q, status, position, sort]);

  async function save() {
    if (!edit) return;
    const name = (edit.name || "").trim();
    if (name.length < 2) return void toast.error("اكتب اسم المرشح");
    const num = (v: unknown) =>
      v === "" || v == null || Number.isNaN(+(v as number)) ? null : +(v as number);
    const row: any = {
      name,
      phone: (edit.phone || "").trim(),
      position: (edit.position || "").trim(),
      branch: edit.branch || "",
      nationality: (edit.nationality || "").trim(),
      age: num(edit.age),
      experience_years: num(edit.experience_years),
      expected_salary: num(edit.expected_salary),
      source: (edit.source || "").trim(),
      status: edit.status || "new",
      s_exp: num(edit.s_exp),
      s_comm: num(edit.s_comm),
      s_look: num(edit.s_look),
      s_skill: num(edit.s_skill),
      s_att: num(edit.s_att),
      interview_date: edit.interview_date || null,
      link: (edit.link || "").trim(),
      notes: (edit.notes || "").trim(),
      updated_at: new Date().toISOString(),
    };
    const { error } = edit.id ? await T().update(row).eq("id", edit.id) : await T().insert(row);
    if (error) return void toast.error("تعذّر الحفظ");
    toast.success("تم الحفظ");
    setEdit(null);
    void load();
  }
  async function setSt(c: Cand, s: Status) {
    setRows((r) => (r || []).map((x) => (x.id === c.id ? { ...x, status: s } : x)));
    const { error } = await T()
      .update({ status: s, updated_at: new Date().toISOString() })
      .eq("id", c.id);
    if (error) {
      toast.error("تعذّر التحديث");
      void load();
    }
  }
  async function del(c: Cand) {
    if (!window.confirm(`حذف المرشح ${c.name} نهائياً؟`)) return;
    const { error } = await T().delete().eq("id", c.id);
    if (error) return void toast.error("تعذّر الحذف");
    setEdit(null);
    void load();
  }

  if (missing)
    return (
      <>
        <PageTitle>المرشحون</PageTitle>
        <div className="card-soft text-sm text-muted-foreground">
          الصفحة تحتاج تحديث قاعدة البيانات أولاً.
        </div>
      </>
    );
  const count = (f: (r: Cand) => boolean) => (rows || []).filter(f).length;
  const set = (k: keyof Cand, v: unknown) => setEdit((e) => ({ ...(e || {}), [k]: v }));

  return (
    <>
      <PageTitle sub="سجّل المرشحين للوظائف، قيّم كل واحد، ورتّبهم من الأفضل إلى الأضعف. بياناتهم تظهر لك فقط.">
        المرشحون
      </PageTitle>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["كل المرشحين", count(() => true)],
            ["قيد المتابعة", count((r) => !["rejected", "hired"].includes(r.status))],
            ["مقابلات", count((r) => r.status === "interview")],
            ["تم تعيينهم", count((r) => r.status === "hired")],
          ] as const
        ).map(([l, n]) => (
          <div key={l} className="card-soft text-center">
            <div className="text-2xl font-bold text-primary">{n}</div>
            <div className="text-xs text-muted-foreground">{l}</div>
          </div>
        ))}
      </div>

      <Bar>
        <Button onClick={() => setEdit({ ...EMPTY })}>
          <Plus />
          مرشح جديد
        </Button>
        <Inp
          aria-label="بحث"
          placeholder="بحث بالاسم أو الجوال أو الوظيفة"
          className="w-auto min-w-52"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Sel
          aria-label="الحالة"
          className="w-auto"
          value={status}
          onChange={(e) => setStatus(e.target.value as any)}
          options={[
            ["active", "قيد المتابعة"],
            ["all", "الكل"],
            ...(Object.keys(STATUS) as Status[]).map(
              (k) => [k, STATUS[k].label] as [string, string],
            ),
          ]}
        />
        <Sel
          aria-label="الوظيفة"
          className="w-auto"
          value={position}
          onChange={(e) => setPosition(e.target.value)}
          options={[["", "كل الوظائف"], ...positions.map((p) => [p, p] as [string, string])]}
        />
        <Sel
          aria-label="الترتيب"
          className="w-auto"
          value={sort}
          onChange={(e) => setSort(e.target.value as any)}
          options={[
            ["best", "الأفضل أولاً"],
            ["worst", "الأضعف أولاً"],
            ["new", "الأحدث"],
            ["exp", "الأكثر خبرة"],
            ["salary", "الأقل راتباً"],
          ]}
        />
      </Bar>

      <div className="mt-4 space-y-3">
        {!rows ? (
          <p className="text-sm text-muted-foreground">جاري التحميل…</p>
        ) : !shown.length ? (
          <Card>
            <p className="text-sm text-muted-foreground">
              {rows.length
                ? "ما فيه مرشحين بهذا الفلتر."
                : "ما أضفت مرشحين بعد. اضغط «مرشح جديد»، أو أرسل لي معلوماتهم وأضيفهم لك."}
            </p>
          </Card>
        ) : (
          shown.map((c, i) => {
            const sc = scoreOf(c),
              g = grade(sc);
            return (
              <section key={c.id} className="card-soft">
                <div className="flex flex-wrap items-start gap-3">
                  <div
                    className={cn(
                      "flex size-12 shrink-0 flex-col items-center justify-center rounded-full text-sm font-bold",
                      sc == null
                        ? "bg-muted text-muted-foreground"
                        : sc >= 80
                          ? "bg-st-green-soft text-st-green"
                          : sc >= 65
                            ? "bg-st-yellow-soft text-st-yellow"
                            : sc >= 50
                              ? "bg-st-orange-soft text-st-orange"
                              : "bg-st-red-soft text-st-red",
                    )}
                  >
                    {sc == null ? "—" : sc}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {sort === "best" && sc != null && i < 3 ? (
                        <Star className="size-4 text-st-yellow" />
                      ) : null}
                      <button
                        type="button"
                        className="text-base font-bold text-primary hover:underline"
                        onClick={() => setEdit(c)}
                      >
                        {c.name}
                      </button>
                      <Tag c={STATUS[c.status].c}>{STATUS[c.status].label}</Tag>
                      <Tag c={g.c}>{g.t}</Tag>
                    </div>
                    <div className="mt-1 text-sm text-muted-foreground">
                      {[
                        c.position,
                        c.branch,
                        c.nationality,
                        c.age ? `${c.age} سنة` : "",
                        c.experience_years != null ? `خبرة ${c.experience_years} سنة` : "",
                        c.expected_salary != null ? `يطلب ${c.expected_salary} ريال` : "",
                        c.interview_date ? `مقابلة ${c.interview_date}` : "",
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </div>
                    {c.notes ? <p className="mt-1 line-clamp-2 text-sm">{c.notes}</p> : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {c.phone ? (
                      <a
                        aria-label={`اتصال ${c.name}`}
                        className="inline-flex size-9 items-center justify-center rounded-md border"
                        href={`tel:${c.phone}`}
                      >
                        <Phone className="size-4" />
                      </a>
                    ) : null}
                    {c.phone ? (
                      <a
                        aria-label={`واتساب ${c.name}`}
                        className="inline-flex size-9 items-center justify-center rounded-md border"
                        target="_blank"
                        rel="noreferrer"
                        href={waLink(c.phone)}
                      >
                        <MessageCircle className="size-4" />
                      </a>
                    ) : null}
                    <Sel
                      aria-label="تغيير الحالة"
                      className="w-auto"
                      value={c.status}
                      onChange={(e) => void setSt(c, e.target.value as Status)}
                      options={(Object.keys(STATUS) as Status[]).map(
                        (k) => [k, STATUS[k].label] as [string, string],
                      )}
                    />
                  </div>
                </div>
              </section>
            );
          })
        )}
      </div>

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? "تعديل مرشح" : "مرشح جديد"}
        wide
      >
        {edit ? (
          <div className="space-y-4">
            <Grid>
              <F label="الاسم *">
                <Inp value={edit.name || ""} onChange={(e) => set("name", e.target.value)} />
              </F>
              <F label="الجوال">
                <Inp
                  dir="ltr"
                  value={edit.phone || ""}
                  onChange={(e) => set("phone", e.target.value)}
                />
              </F>
              <F label="الوظيفة المتقدم لها">
                <Inp
                  value={edit.position || ""}
                  onChange={(e) => set("position", e.target.value)}
                />
              </F>
              <F label="الفرع">
                <Inp value={edit.branch || ""} onChange={(e) => set("branch", e.target.value)} />
              </F>
              <F label="الجنسية">
                <Inp
                  value={edit.nationality || ""}
                  onChange={(e) => set("nationality", e.target.value)}
                />
              </F>
              <F label="العمر">
                <Inp
                  type="number"
                  min={14}
                  max={80}
                  value={edit.age ?? ""}
                  onChange={(e) => set("age", e.target.value)}
                />
              </F>
              <F label="سنوات الخبرة">
                <Inp
                  type="number"
                  min={0}
                  step="0.5"
                  value={edit.experience_years ?? ""}
                  onChange={(e) => set("experience_years", e.target.value)}
                />
              </F>
              <F label="الراتب المطلوب (ريال)">
                <Inp
                  type="number"
                  min={0}
                  value={edit.expected_salary ?? ""}
                  onChange={(e) => set("expected_salary", e.target.value)}
                />
              </F>
              <F label="المصدر (مين رشّحه؟)">
                <Inp value={edit.source || ""} onChange={(e) => set("source", e.target.value)} />
              </F>
              <F label="تاريخ المقابلة">
                <Inp
                  type="date"
                  value={edit.interview_date || ""}
                  onChange={(e) => set("interview_date", e.target.value)}
                />
              </F>
              <F label="الحالة">
                <Sel
                  value={edit.status || "new"}
                  onChange={(e) => set("status", e.target.value)}
                  options={(Object.keys(STATUS) as Status[]).map(
                    (k) => [k, STATUS[k].label] as [string, string],
                  )}
                />
              </F>
              <F label="رابط السيرة الذاتية (اختياري)">
                <Inp
                  dir="ltr"
                  value={edit.link || ""}
                  onChange={(e) => set("link", e.target.value)}
                />
              </F>
            </Grid>
            <div className="rounded-xl bg-muted/60 p-3">
              <div className="mb-2 flex items-center justify-between text-sm font-semibold text-primary">
                <span>التقييم (١ ضعيف … ٥ ممتاز)</span>
                <span>
                  {(() => {
                    const s = scoreOf(edit as any);
                    return s == null ? "غير مقيَّم" : `${s}٪ · ${grade(s).t}`;
                  })()}
                </span>
              </div>
              <div className="space-y-2">
                {SCORES.map(([k, label, w]) => (
                  <div key={k} className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="w-36">
                      {label} <span className="text-xs text-muted-foreground">({w}٪)</span>
                    </span>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          aria-label={`${label} ${n}`}
                          onClick={() => set(k, (edit as any)[k] === n ? null : n)}
                          className={cn(
                            "size-8 rounded-md border text-sm font-semibold",
                            (edit as any)[k] === n
                              ? "border-primary bg-primary text-primary-foreground"
                              : "bg-white",
                          )}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <F label="ملاحظات المقابلة" wide>
              <textarea
                className="field min-h-24"
                value={edit.notes || ""}
                onChange={(e) => set("notes", e.target.value)}
              />
            </F>
            <div className="flex items-center gap-2">
              <Button onClick={() => void save()}>حفظ</Button>
              <Button variant="outline" onClick={() => setEdit(null)}>
                إلغاء
              </Button>
              {edit.id ? (
                <Button
                  variant="ghost"
                  className="ms-auto text-st-red"
                  onClick={() => void del(edit as Cand)}
                >
                  <Trash2 />
                  حذف
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
