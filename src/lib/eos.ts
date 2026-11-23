/* eslint-disable @typescript-eslint/no-explicit-any -- employees come from the untyped HR store */
// End-of-service award (مكافأة نهاية الخدمة), Saudi Labor Law:
//  * Art. 84: half a month's wage for each of the first five years of service, a full month's wage for each
//    year after that; parts of a year count proportionally. Wage = the last wage (basic + regular allowances).
//  * Art. 85 (resignation): nothing under 2 years, one third for 2–5 years, two thirds for 5–10 years,
//    the full award from 10 years.
// Unpaid leave days are not counted as service.

const n = (v: unknown) => (Number.isFinite(+(v as number)) ? +(v as number) : 0);
const r2 = (x: number) => Math.round(x * 100) / 100;
const valid = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
const days = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);

export type Eos = {
  /** service counted, in days and years */
  days: number;
  years: number;
  /** monthly wage the award is based on */
  wage: number;
  /** contract end / termination by the employer */
  full: number;
  /** if the employee resigns */
  resignation: number;
  factor: number;
};

export function resignationFactor(years: number) {
  return years < 2 ? 0 : years < 5 ? 1 / 3 : years < 10 ? 2 / 3 : 1;
}

export function endOfService(e: any, asOf: string, unpaidDays = 0): Eos | null {
  if (!valid(e?.start) || !valid(asOf)) return null;
  const wage = n(e.salary) + n(e.housing) + n(e.transport) + n(e.otherAllow);
  const d = Math.max(0, days(e.start, asOf) - Math.max(0, unpaidDays));
  const years = d / 365;
  const full = wage * (Math.min(years, 5) * 0.5 + Math.max(years - 5, 0));
  const factor = resignationFactor(years);
  return { days: d, years, wage, full: r2(full), resignation: r2(full * factor), factor };
}

/** "3 سنوات و4 أشهر" style label for a service length in days. */
export function serviceLabel(d: number) {
  const y = Math.floor(d / 365);
  const m = Math.floor((d % 365) / 30.42);
  const ys = y === 0 ? "" : y === 1 ? "سنة" : y === 2 ? "سنتان" : y <= 10 ? `${y} سنوات` : `${y} سنة`;
  const ms = m === 0 ? "" : m === 1 ? "شهر" : m === 2 ? "شهران" : m <= 10 ? `${m} أشهر` : `${m} شهراً`;
  return [ys, ms].filter(Boolean).join(" و") || "أقل من شهر";
}
