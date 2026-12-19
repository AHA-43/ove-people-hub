import { useEffect, useState } from "react";
import { Heart, MessageCircle, Plus, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { askNote } from "../note-dialog";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { uid, dstat, cstat, needsHC, needsIQ, g2h, h2g, DAYS, TODAY } from "@/lib/engine";
import { change, guardDates } from "@/lib/hr";
import { ibanOk } from "@/lib/bank";
import { PageTitle, Bar, Inp, Sel, F, Grid, Modal, Tag, Rng } from "../ui";
import { Table, Exports, Edit, Remove, Submit } from "./shared";
import { toast } from "sonner";
import { AppStatus, InviteQueue, inviteOne, useAccounts } from "./accounts";
import { EmployeeDocs } from "./docs-archive";
import { DocsFill } from "./docs-fill";
import { DocsBulk } from "./docs-bulk";
import { openProfile } from "./profile";

export function Employees() {
  const s = useStore();
  const acc = useAccounts();
  const [q, setQ] = useState("");
  const [br, setBr] = useState("");
  const [status, setStatus] = useState("active");
  const [draft, setDraft] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [hijri, setHijri] = useState("");
  const [effective, setEffective] = useState(TODAY);
  const list = s.emps.filter(
    (e: any) =>
      (!br || e.branch === br) &&
      (!status || e.status === status) &&
      (e.name + " " + e.code).includes(q),
  );
  const set = (k: string, v: any) => setDraft((d: any) => ({ ...d, [k]: v }));
  const open = (e?: any) => {
    setHijri("");
    setEffective(TODAY);
    setDraft(
      e
        ? structuredClone(e)
        : {
            id: uid(),
            name: "",
            code: "",
            codeDev: "",
            cat: "موظف فرع",
            branch: s.cfg.branches[0],
            nat: "سعودي",
            status: "active",
            shiftIn: "",
            shiftOut: "",
            restDay: "",
            hist: [],
            bhist: [],
            dow: {},
            ctype: "محدد المدة",
            annual: s.cfg.annual,
          },
    );
  };
  // Arriving from an employee profile with ?edit=<id>: open that employee's form once.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("edit");
    const e = id ? s.emps.find((x: any) => x.id === id) : null;
    if (e) {
      open(e);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!draft) return;
    const old = s.emps.find((e: any) => e.id === draft.id);
    const shiftChanged = old && (old.shiftIn !== draft.shiftIn || old.shiftOut !== draft.shiftOut);
    const branchChanged = old && old.branch !== draft.branch;
    if ((shiftChanged || branchChanged) && !guardDates([effective])) return;
    const e = structuredClone(draft);
    if (hijri) {
      const date = h2g(hijri);
      if (!date) {
        toast.error("التاريخ الهجري غير صحيح");
        return;
      }
      e.hcEnd = date;
    }
    if ((e.shiftIn && !e.shiftOut) || (!e.shiftIn && e.shiftOut)) {
      toast.error("أدخل بداية ونهاية الدوام");
      return;
    }
    for (const [k, v] of Object.entries((e.dow || {}) as Record<string, { in?: string; out?: string }>)) {
      if (!v.in || !v.out) {
        toast.error(`أدخل بداية ونهاية الدوام ليوم ${DAYS[+k]}`);
        return;
      }
    }
    if (e.start && e.end && e.end < e.start) {
      toast.error("نهاية العقد قبل البداية");
      return;
    }
    if (shiftChanged && old) {
      if (!e.hist?.length && old.shiftIn && old.shiftOut)
        e.hist = [{ from: old.start || "2000-01-01", in: old.shiftIn, out: old.shiftOut }];
      e.hist = [
        ...(e.hist || []).filter((h: any) => h.from !== effective),
        { from: effective, in: e.shiftIn, out: e.shiftOut },
      ];
    }
    if (branchChanged && old) {
      if (!e.bhist?.length) e.bhist = [{ from: old.start || "2000-01-01", branch: old.branch }];
      e.bhist = [
        ...(e.bhist || []).filter((h: any) => h.from !== effective),
        { from: effective, branch: e.branch },
      ];
    }
    setBusy(true);
    const ok = await change(old ? "تعديل موظف" : "إضافة موظف", e.name, () => {
      const i = s.emps.findIndex((x: any) => x.id === e.id);
      if (i < 0) s.emps.push(e);
      else s.emps[i] = e;
    });
    setBusy(false);
    if (ok) setDraft(null);
  }
  const rows = [
    [
      "الاسم",
      "رقم البصمة",
      "جهاز البصمة",
      "الفئة",
      "الفرع",
      "الجنسية",
      "الحالة",
      "بداية العقد",
      "نهاية العقد",
      "الشهادة الصحية",
      "الإقامة",
    ],
    ...list.map((e: any) => [
      e.name,
      e.code,
      e.codeDev,
      e.cat,
      e.branch,
      e.nat,
      e.status,
      e.start,
      e.end,
      e.hcEnd,
      e.iqEnd,
    ]),
  ];
  return (
    <>
      <PageTitle sub={`${s.emps.length} موظف في OVE`}>الموظفون</PageTitle>
      <Bar>
        <div className="relative flex-1 min-w-40">
          <Inp
            aria-label="بحث الموظفين"
            placeholder="ابحث بالاسم أو رقم البصمة"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <Search className="absolute end-3 top-3 size-4 text-muted-foreground pointer-events-none" />
        </div>
        <Sel
          aria-label="الفرع"
          className="w-auto"
          value={br}
          onChange={(e) => setBr(e.target.value)}
          options={[["", "كل الفروع"], ...s.cfg.branches]}
        />
        <Sel
          aria-label="الحالة"
          className="w-auto"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={[
            ["active", "على رأس العمل"],
            ["inactive", "منتهي الخدمة"],
            ["", "الكل"],
          ]}
        />
        <Button onClick={() => open()}>
          <Plus />
          إضافة موظف
        </Button>
        <InviteQueue />
        <DocsFill />
        <DocsBulk />
        <Exports name="ove-employees" rows={rows} />
      </Bar>
      <div className="mt-5">
        <Table
          heads={["الموظف", "الفرع / الفئة", "الدوام", "الوثائق", "العقد", "التطبيق", ""]}
          empty={!list.length}
        >
          {list.map((e: any) => (
            <tr
              key={e.id}
              className="cursor-pointer"
              onClick={(ev) => {
                // The whole row / card opens the profile; its own buttons and links keep working.
                if ((ev.target as HTMLElement).closest("button,a,input,select,label")) return;
                openProfile(e.id);
              }}
            >
              <td>
                <button type="button" onClick={() => openProfile(e.id)} className="text-start font-semibold text-primary underline-offset-4 hover:underline">{e.name}</button>
                <span className="text-xs text-muted-foreground">
                  {e.nat}
                  {e.natInferred ? " · تحتاج تأكيد" : ""}
                </span>
              </td>
              <td>
                {e.branch}
                <div className="text-xs text-muted-foreground">{e.cat}</div>
              </td>
              <td>
                <Rng a={e.shiftIn} b={e.shiftOut} />
              </td>
              <td className="space-y-1">
                {needsHC(e) && (
                  <div>
                    <Tag c={dstat(e.hcEnd).c}>الصحية: {dstat(e.hcEnd).t}</Tag>
                  </div>
                )}
                {needsIQ(e) && <Tag c={dstat(e.iqEnd).c}>الإقامة: {dstat(e.iqEnd).t}</Tag>}
              </td>
              <td>
                <Tag c={cstat(e).c}>{cstat(e).t}</Tag>
              </td>
              <td>
                <AppStatus a={acc?.get(e.id)} />
              </td>
              <td>
                <Bar>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    title="دعوة لتطبيق الموظف عبر واتساب (مع رمز تسجيل بالجوال)"
                    aria-label="دعوة لتطبيق الموظف"
                    onClick={() => inviteOne(e)}
                  >
                    <MessageCircle />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    title="أرسل شكرًا وتقديرًا لهذا الموظف (يصله إشعار في التطبيق)"
                    aria-label="شكر وتقدير"
                    onClick={async () => {
                      const msg = await askNote({ title: `شكر وتقدير لـ ${e.name}`, hint: "اكتب رسالة شكر قصيرة تصله كإشعار، أو اتركها فارغة لرسالة جاهزة.", approve: true, confirm: "أرسل الشكر" });
                      if (msg === null) return;
                      const { data, error } = await (supabase.rpc as any)("hr_send_kudos", { p_emp: e.id, p_msg: msg || "k1" });
                      if (error) return void toast.error("تعذّر الإرسال.");
                      if (!data) return void toast.warning("الموظف لم يسجّل في التطبيق بعد، فلم يصله الشكر.");
                      toast.success("وصل الشكر للموظف.");
                    }}
                  >
                    <Heart />
                  </Button>
                  <EmployeeDocs e={e} />
                  <Edit onClick={() => open(e)} />
                  <Remove
                    onRemove={async () => {
                      if (
                        Object.keys(s.att).some((k) => k.startsWith(e.id + "|")) ||
                        Object.keys(s.roster).some((k) => k.startsWith(e.id + "|")) ||
                        s.leaves.some((l: any) => l.emp === e.id)
                      ) {
                        toast.error(
                          "للموظف سجلات مرتبطة. غيّر الحالة إلى منتهي الخدمة بدلاً من الحذف.",
                        );
                        return;
                      }
                      await change("حذف موظف", e.name, () => {
                        s.emps = s.emps.filter((x: any) => x.id !== e.id);
                      });
                    }}
                  />
                </Bar>
              </td>
            </tr>
          ))}
        </Table>
      </div>
      <Modal wide title="بيانات الموظف" open={!!draft} onClose={() => setDraft(null)}>
        {draft && (
          <form onSubmit={submit} className="space-y-5">
            <Grid>
              {[
                ["name", "الاسم"],
                ["position", "المسمى الوظيفي"],
                ["code", "رقم البصمة"],
                ["phone", "الجوال"],
                ["altPhones", "أرقام جوال إضافية (يسجّل ويدخل بأي منها، افصل بفاصلة)"],
                ["email", "البريد الإلكتروني (لتطبيق الموظف)"],
              ].map(([k = "", l = ""]) => (
                <F key={k} label={l}>
                  <Inp
                    required={k === "name"}
                    value={draft[k] || ""}
                    onChange={(e) => set(k, e.target.value)}
                  />
                </F>
              ))}
              <F label="جهاز البصمة">
                <Sel
                  value={draft.codeDev || ""}
                  onChange={(e) => set("codeDev", e.target.value)}
                  options={["", ...s.cfg.branches]}
                />
              </F>
              <F label="الفئة">
                <Sel
                  value={draft.cat}
                  onChange={(e) => set("cat", e.target.value)}
                  options={s.cfg.cats}
                />
              </F>
              <F label="الفرع">
                <Sel
                  value={draft.branch}
                  onChange={(e) => set("branch", e.target.value)}
                  options={s.cfg.branches}
                />
              </F>
              <F label="الجنسية">
                <Sel
                  value={draft.nat}
                  onChange={(e) => {
                    set("nat", e.target.value);
                    set("natInferred", false);
                  }}
                  options={["سعودي", "غير سعودي"]}
                />
              </F>
              <F label="الحالة">
                <Sel
                  value={draft.status}
                  onChange={(e) => set("status", e.target.value)}
                  options={[
                    ["active", "على رأس العمل"],
                    ["inactive", "منتهي الخدمة"],
                  ]}
                />
              </F>
              <F label="المدير المباشر">
                <Sel
                  value={draft.mgr || ""}
                  onChange={(e) => set("mgr", e.target.value)}
                  options={[
                    ["", "— بدون مدير —"],
                    ...s.emps
                      .filter((x: any) => x.status !== "inactive" && x.id !== draft.id)
                      .map((x: any) => [x.id, x.position ? `${x.name} (${x.position})` : x.name]),
                  ]}
                />
              </F>
              <F label="بداية الدوام">
                <Inp
                  type="time"
                  value={draft.shiftIn || ""}
                  onChange={(e) => set("shiftIn", e.target.value)}
                />
              </F>
              <F label="نهاية الدوام">
                <Inp
                  type="time"
                  value={draft.shiftOut || ""}
                  onChange={(e) => set("shiftOut", e.target.value)}
                />
              </F>
              <div className="sm:col-span-2 rounded-2xl border border-black/5 bg-muted/40 p-3">
                <div className="mb-1 text-sm font-semibold text-primary">دوام خاص بأيام معينة (اختياري)</div>
                <p className="mb-2 text-xs text-muted-foreground">اتركه فارغًا لليوم الذي يتبع الدوام العام. مثال: الجمعة 11:30 ← 23:30 أو الخميس 17:00 ← 01:00.</p>
                <div className="grid gap-2">
                  {DAYS.map((d: string, i: number) => {
                    const c = (draft.dow || {})[i] || {};
                    const setDay = (k: "in" | "out", v: string) => {
                      const dow = { ...(draft.dow || {}) };
                      const nx = { ...(dow[i] || {}), [k]: v };
                      if (!nx.in && !nx.out) delete dow[i];
                      else dow[i] = nx;
                      set("dow", dow);
                    };
                    return (
                      <div key={d} className="grid grid-cols-[4.5rem_1fr_1fr] items-center gap-2 text-sm">
                        <span className="font-medium">{d}</span>
                        <Inp type="time" aria-label={`${d} بداية`} value={c.in || ""} onChange={(e) => setDay("in", e.target.value)} />
                        <Inp type="time" aria-label={`${d} نهاية`} value={c.out || ""} onChange={(e) => setDay("out", e.target.value)} />
                      </div>
                    );
                  })}
                </div>
              </div>
              <F label="الراحة الأسبوعية">
                <Sel
                  value={draft.restDay ?? ""}
                  onChange={(e) => set("restDay", e.target.value)}
                  options={[
                    ["", "بدون يوم ثابت"],
                    ...DAYS.map((d: string, i: number) => [String(i), d] as [string, string]),
                  ]}
                />
              </F>
              <F label="سماح الدخول (دقيقة)">
                <Inp
                  type="number"
                  min="0"
                  value={draft.grace ?? ""}
                  placeholder={String(s.cfg.grace)}
                  onChange={(e) => set("grace", e.target.value)}
                />
              </F>
              <F label="تاريخ سريان تغيير الدوام أو الفرع">
                <Inp
                  required
                  type="date"
                  value={effective}
                  onChange={(e) => setEffective(e.target.value)}
                />
              </F>
              <F label="نوع العقد">
                <Sel
                  value={draft.ctype || ""}
                  onChange={(e) => set("ctype", e.target.value)}
                  options={["", "محدد المدة", "غير محدد المدة"]}
                />
              </F>
              {[
                ["start", "بداية العقد"],
                ["end", "نهاية العقد"],
              ].map(([k = "", l = ""]) => (
                <F key={k} label={l}>
                  <Inp
                    type="date"
                    value={draft[k] || ""}
                    onChange={(e) => set(k, e.target.value)}
                  />
                </F>
              ))}
              <F label="رصيد الإجازة السنوي">
                <Inp
                  type="number"
                  min="0"
                  value={draft.annual ?? ""}
                  onChange={(e) => set("annual", e.target.value)}
                />
              </F>
              {[
                ["salary", "الراتب الأساسي (ريال)"],
                ["housing", "بدل السكن"],
                ["transport", "بدل النقل"],
                ["otherAllow", "بدلات أخرى"],
              ].map(([k = "", l = ""]) => (
                <F key={k} label={l}>
                  <Inp
                    type="number"
                    min="0"
                    step="0.01"
                    value={draft[k] ?? ""}
                    onChange={(e) => set(k, e.target.value)}
                  />
                </F>
              ))}
              <F label="رقم الآيبان (IBAN) لتحويل الراتب">
                <Inp
                  dir="ltr"
                  placeholder="SA00 0000 0000 0000 0000 0000"
                  value={draft.iban ?? ""}
                  onChange={(e) => set("iban", e.target.value.toUpperCase())}
                />
                {draft.iban && !ibanOk(draft.iban) ? <span className="text-xs text-st-red">الآيبان غير صحيح</span> : null}
              </F>
              {draft.nat === "سعودي" ? (
                <F label="مسجّل في التأمينات الاجتماعية (يُخصم 9.75%)">
                  <input type="checkbox" checked={draft.gosi !== false} onChange={(e) => set("gosi", e.target.checked)} />
                </F>
              ) : null}
              <F label="يحتاج تحقق">
                <input
                  type="checkbox"
                  checked={!!draft.verify}
                  onChange={(e) => set("verify", e.target.checked)}
                />
              </F>
            </Grid>
            <details className="border-t pt-3">
              <summary className="cursor-pointer font-semibold text-primary">
                دوامات حسب اليوم
              </summary>
              <div className="mt-3 space-y-2">
                {DAYS.map((d: string, i: number) => (
                  <div className="grid grid-cols-3 gap-2 items-center" key={d}>
                    <span>{d}</span>
                    {["in", "out"].map((k) => (
                      <Inp
                        key={k}
                        aria-label={`${d} ${k === "in" ? "دخول" : "خروج"}`}
                        type="time"
                        value={draft.dow?.[i]?.[k] || ""}
                        onChange={(e) =>
                          set("dow", {
                            ...draft.dow,
                            [i]: { ...draft.dow?.[i], [k]: e.target.value },
                          })
                        }
                      />
                    ))}
                  </div>
                ))}
              </div>
            </details>
            <div className="border-t pt-4">
              <h3 className="font-semibold text-primary mb-3">الوثائق</h3>
              <Grid>
                {needsHC(draft) && (
                  <>
                    <F label="رقم الشهادة الصحية">
                      <Inp value={draft.hcNo || ""} onChange={(e) => set("hcNo", e.target.value)} />
                    </F>
                    <F label="نهاية الشهادة — ميلادي">
                      <Inp
                        type="date"
                        value={draft.hcEnd || ""}
                        onChange={(e) => {
                          setHijri("");
                          set("hcEnd", e.target.value);
                        }}
                      />
                    </F>
                    <F label="نهاية الشهادة — هجري">
                      <Inp
                        dir="ltr"
                        placeholder="1448/11/09"
                        value={hijri}
                        onChange={(e) => setHijri(e.target.value)}
                      />
                      <span className="text-xs text-muted-foreground">
                        {hijri
                          ? h2g(hijri) || "تاريخ غير صالح"
                          : draft.hcEnd
                            ? g2h(draft.hcEnd)
                            : ""}
                      </span>
                    </F>
                  </>
                )}
                {draft.nat !== "سعودي" && (
                  <>
                    <F label="رقم رخصة العمل (قوى)">
                      <Inp value={draft.workPermitNo || ""} onChange={(e) => set("workPermitNo", e.target.value)} />
                    </F>
                    <F label="انتهاء رخصة العمل">
                      <Inp type="date" value={draft.workPermitEnd || ""} onChange={(e) => set("workPermitEnd", e.target.value)} />
                    </F>
                  </>
                )}
                {needsIQ(draft) && (
                  <>
                    <F label="رقم الإقامة">
                      <Inp value={draft.iqNo || ""} onChange={(e) => set("iqNo", e.target.value)} />
                    </F>
                    <F label="نهاية الإقامة">
                      <Inp
                        type="date"
                        value={draft.iqEnd || ""}
                        onChange={(e) => set("iqEnd", e.target.value)}
                      />
                    </F>
                  </>
                )}
                {[
                  ["nameEn", "الاسم بالإنجليزي (كما في العقد)"],
                  ["passport", "رقم الجواز"],
                  ["contractNo", "رقم العقد (قوى)"],
                ].map(([k = "", l = ""]) => (
                  <F key={k} label={l}>
                    <Inp value={draft[k] || ""} onChange={(e) => set(k, e.target.value)} />
                  </F>
                ))}
              </Grid>
            </div>
            <F label="ملاحظات">
              <textarea
                className="field h-24 py-2"
                value={draft.notes || ""}
                onChange={(e) => set("notes", e.target.value)}
              />
            </F>
            <Submit busy={busy} />
          </form>
        )}
      </Modal>
    </>
  );
}
