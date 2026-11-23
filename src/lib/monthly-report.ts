/* eslint-disable @typescript-eslint/no-explicit-any -- the engine works on untyped state */
/**
 * Owner's monthly report (portrait A4, OVE branding): attendance & lateness per branch, top latecomers,
 * leaves taken, payroll, and documents / contracts that are expired or expire within 60 days.
 */
import { MN, TODAY, branchOn, cstat, diffDays, fmtM, monthRows, needsHC, needsIQ } from "@/lib/engine";
import { isTestEmployee } from "@/lib/schedule-pdf";
import { payrollLine } from "@/components/ove/screens/payroll";

const C = { deep: "#2B4729", green: "#3D5A2E", olive: "#7E8B63", soft: "#E6E9DC", cream: "#F4F0E8", ink: "#1F2A1F", muted: "#6B7262", red: "#B3402F", gold: "#B9862C", ok: "#2F7A52" };
const esc = (s: any) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const money = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
export const monthLabel = (m: string) => `${MN[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;

export type PayrollInfo = { paid: boolean; total: number; count: number; note?: string } | null;

export type RatingRow = { emp_id: string; score: number; note: string };
const STARS = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

export function monthlyReportHtml(s: any, m: string, pay: PayrollInfo, ratings: RatingRow[] = []) {
  const emps = (s.emps as any[]).filter((e) => e.status !== "inactive" && !isTestEmployee(e.name));
  const ids = new Set(emps.map((e) => e.id));
  const rows = (monthRows(m) as any[]).filter((r) => ids.has(r.e.id));

  // ---- attendance per branch + per employee
  const B: Record<string, { present: number; late: number; mins: number; absent: number }> = {};
  const E: Record<string, { name: string; late: number; mins: number; absent: number }> = {};
  for (const r of rows) {
    if (r.absent && !r.needs) continue;
    const br = (branchOn(r.e, r.d) || "الإدارة").replace("فرع ", "");
    const b = (B[br] ||= { present: 0, late: 0, mins: 0, absent: 0 });
    const e = (E[r.e.id] ||= { name: r.e.name, late: 0, mins: 0, absent: 0 });
    if (r.absent) {
      b.absent++;
      e.absent++;
    } else {
      b.present++;
      if (r.over > 0 && !(r.appr && r.appr.late)) {
        b.late++;
        b.mins += r.over;
        e.late++;
        e.mins += r.over;
      }
    }
  }
  const tot = Object.values(B).reduce((t, b) => ({ p: t.p + b.present, l: t.l + b.late, m: t.m + b.mins, a: t.a + b.absent }), { p: 0, l: 0, m: 0, a: 0 });
  const rate = tot.p ? Math.round(((tot.p - tot.l) / tot.p) * 100) : 0;
  const top = Object.values(E).filter((x) => x.late || x.absent).sort((a, b) => b.mins - a.mins || b.absent - a.absent).slice(0, 10);
  const perfect = emps.filter((e) => e.cat === "موظف فرع" && rows.some((r) => r.e.id === e.id && !r.absent) && !E[e.id]?.late && !E[e.id]?.absent);

  // ---- leaves overlapping the month
  const mStart = m + "-01";
  const mEnd = m + "-" + String(new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate()).padStart(2, "0");
  const leaves = (s.leaves as any[])
    .filter((l) => ids.has(l.emp) && l.from <= mEnd && l.to >= mStart)
    .map((l) => ({ ...l, name: emps.find((e) => e.id === l.emp)?.name }))
    .sort((a, b) => (a.from < b.from ? -1 : 1));
  const leaveDays = leaves.reduce((t, l) => t + (+l.days || 0), 0);

  // ---- payroll (stored run, otherwise an estimate from salaries without absences/penalties)
  const est = emps.map((e) => payrollLine(e, 0, 0)).filter((l) => l.gross > 0);
  const noSalary = emps.filter((e) => !payrollLine(e, 0, 0).gross).map((e) => e.name);
  const payTotal = pay ? pay.total : est.reduce((t, l) => t + l.net, 0);
  const payCount = pay ? pay.count : est.length;

  // ---- documents & contracts (expired or within 60 days)
  const docs: { name: string; what: string; d: number; date: string }[] = [];
  for (const e of emps) {
    if (needsIQ(e) && e.iqEnd) docs.push({ name: e.name, what: "الإقامة", d: diffDays(e.iqEnd, TODAY), date: e.iqEnd });
    if (needsHC(e)) docs.push({ name: e.name, what: "الشهادة الصحية", d: e.hcEnd ? diffDays(e.hcEnd, TODAY) : -99999, date: e.hcEnd || "" });
    if (e.end) docs.push({ name: e.name, what: "العقد", d: cstat(e).d, date: e.end });
  }
  const docAlerts = docs.filter((x) => x.d <= 60).sort((a, b) => a.d - b.d);

  // ---- HTML
  const card = (n: string, label: string, color = C.deep) =>
    `<div style="flex:1;background:#fff;border-radius:14px;padding:14px 16px;border:1px solid ${C.soft}"><div style="font-size:26px;font-weight:800;color:${color}">${n}</div><div style="color:${C.muted};font-size:13px;margin-top:2px">${esc(label)}</div></div>`;
  const h2 = (t: string) => `<h2 style="margin:26px 0 10px;font-size:18px;color:${C.deep};display:inline-block;border-bottom:4px solid ${C.olive};padding-bottom:2px">${esc(t)}</h2>`;
  const table = (heads: string[], body: string[][], widths?: string[]) =>
    `<table style="width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;font-size:13px"><thead><tr>${heads
      .map((h, i) => `<th style="background:${C.green};color:#fff;padding:9px 10px;text-align:${i ? "center" : "right"};${widths?.[i] ? `width:${widths[i]}` : ""}">${esc(h)}</th>`)
      .join("")}</tr></thead><tbody>${body
      .map((r, j) => `<tr style="background:${j % 2 ? "#FAF8F3" : "#fff"}">${r.map((c, i) => `<td style="padding:8px 10px;border-bottom:1px solid ${C.soft};text-align:${i ? "center" : "right"}">${c}</td>`).join("")}</tr>`)
      .join("")}</tbody></table>`;
  const none = (t: string) => `<div style="background:#fff;border-radius:12px;padding:14px;color:${C.muted};border:1px solid ${C.soft}">${esc(t)}</div>`;
  const docColor = (d: number) => (d < 0 ? C.red : d <= 30 ? C.gold : C.olive);
  const docText = (d: number) => (d === -99999 ? "غير مسجّلة" : d < 0 ? `منتهية منذ ${-d} يوم` : `تنتهي بعد ${d} يوم`);

  return `<div dir="rtl" style="width:900px;background:${C.cream};font-family:'Thmanyah Sans','IBM Plex Sans Arabic',Tahoma,sans-serif;color:${C.ink}">
  <div style="background:${C.deep};color:#fff;padding:26px 30px;display:flex;justify-content:space-between;align-items:center">
    <div><div style="font-size:26px;font-weight:800">التقرير الشهري</div><div style="opacity:.8;margin-top:4px;font-size:15px">${esc(monthLabel(m))} · ${esc(s.cfg.company || "OVE")}</div></div>
    <img src="/brand/ove-logo.png" crossorigin="anonymous" style="height:60px" />
  </div>
  <div style="height:8px;background:${C.olive}"></div>
  <div style="padding:8px 30px 26px">
    ${h2("الحضور والتأخير")}
    ${rows.length ? `<div style="display:flex;gap:10px">${card(String(tot.p), "أيام حضور")}${card(String(tot.l), "مرات تأخير", C.gold)}${card(tot.m ? fmtM(tot.m) : "0", "مجموع التأخير", C.gold)}${card(String(tot.a), "أيام بدون سجل", C.red)}${card(rate + "%", "الالتزام بالوقت", C.ok)}</div>
    <div style="margin-top:12px">${table(["الفرع", "حضور", "تأخير", "مجموع التأخير", "بدون سجل", "بالوقت"], Object.entries(B).map(([b, x]) => [`<b>${esc(b)}</b>`, String(x.present), String(x.late), x.mins ? fmtM(x.mins) : "—", String(x.absent), `${x.present ? Math.round(((x.present - x.late) / x.present) * 100) : 0}%`]))}</div>` : none("ما فيه بيانات بصمة مستوردة لهذا الشهر.")}
    ${top.length ? `${h2("الأكثر تأخيراً وغياباً")}${table(["الموظف", "مرات التأخير", "مجموع التأخير", "أيام بدون سجل"], top.map((x) => [`<b>${esc(x.name)}</b>`, String(x.late), x.mins ? fmtM(x.mins) : "—", x.absent ? `<span style="color:${C.red};font-weight:700">${x.absent}</span>` : "0"]))}` : ""}
    ${perfect.length ? `<div style="margin-top:12px;background:#E1F1E7;color:${C.ok};border-radius:12px;padding:12px 14px;font-size:14px"><b>التزام كامل 🌿</b> · ${perfect.map((e) => esc(e.name)).join("، ")}</div>` : ""}

    ${h2("الإجازات")}
    ${leaves.length ? `<div style="color:${C.muted};font-size:13px;margin:-4px 0 8px">${leaves.length} إجازة · ${leaveDays} يوم</div>${table(["الموظف", "النوع", "من", "إلى", "الأيام"], leaves.map((l) => [`<b>${esc(l.name)}</b>`, esc(l.type), l.from, l.to, String(l.days)]))}` : none("ما فيه إجازات مسجّلة في هذا الشهر.")}

    ${h2("الرواتب")}
    <div style="display:flex;gap:10px">${card(money(payTotal) + " ريال", pay ? "إجمالي الصافي المصروف" : "الصافي التقديري (قبل الخصومات)")}${card(String(payCount), pay ? "قسيمة" : "موظف براتب مسجّل")}${card(pay ? "معتمدة ✓" : "لم تُعتمد", pay ? (pay.note || "تم الصرف") : "اعتمدها من صفحة الرواتب", pay ? C.ok : C.gold)}</div>
    ${noSalary.length ? `<div style="margin-top:8px;color:${C.gold};font-size:13px">بدون راتب مسجّل: ${noSalary.map(esc).join("، ")}</div>` : ""}

    ${h2("تقييم الأداء")}
    ${(() => {
      const rated = ratings.filter((r) => ids.has(r.emp_id)).map((r) => ({ ...r, name: emps.find((e) => e.id === r.emp_id)?.name || "" })).sort((a, b) => b.score - a.score);
      if (!rated.length) return none("ما تم تقييم أحد لهذا الشهر. قيّمهم من صفحة «تقييم الأداء».");
      const avg = Math.round((rated.reduce((t, r) => t + r.score, 0) / rated.length) * 10) / 10;
      return `<div style="color:${C.muted};font-size:13px;margin:-4px 0 8px">تم تقييم ${rated.length} من ${emps.length} · المتوسط ${avg} من 5</div>` +
        table(["الموظف", "التقييم", "ملاحظة"], rated.map((r) => [`<b>${esc(r.name)}</b>`, `<span style="color:${C.gold};font-size:16px;letter-spacing:1px">${STARS(r.score)}</span>`, esc(r.note || "—")]));
    })()}

    ${h2("الوثائق والعقود (منتهية أو تنتهي خلال 60 يوم)")}
    ${docAlerts.length ? table(["الموظف", "الوثيقة", "التاريخ", "الحالة"], docAlerts.map((x) => [`<b>${esc(x.name)}</b>`, esc(x.what), x.date || "—", `<span style="color:${docColor(x.d)};font-weight:700">${docText(x.d)}</span>`])) : none("كل الوثائق والعقود سارية لأكثر من 60 يوم.")}

    <div style="display:flex;justify-content:space-between;margin-top:26px;color:${C.muted};font-size:12px;border-top:1px solid ${C.soft};padding-top:10px">
      <span>صدر من نظام الموارد البشرية · ${esc(TODAY)}</span><span style="letter-spacing:4px;color:${C.olive}">●●●</span>
    </div>
  </div>
</div>`;
}
