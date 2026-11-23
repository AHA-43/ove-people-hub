/* eslint-disable @typescript-eslint/no-explicit-any -- attendance rows come from the untyped engine port */
/**
 * Suggests penalties from the attendance rows, following the OVE penalties policy (timing section).
 * Owner rule: up to 20 minutes late / early is tolerated, so only longer cases are suggested.
 * The step (1st–4th time) counts repeats of the same offence within the month. Suggestions only:
 * HR approves or dismisses each one.
 */
export type Suggestion = {
  key: string;
  e: any;
  d: string;
  item: number;
  step: number;
  code: string;
  offence: string;
  penalty: string;
  amount: number;
};

const ITEMS: Record<number, { offence: string; codes: string[] }> = {
  3: { offence: "تأخر 16–30 دقيقة دون إذن", codes: ["P10", "P15", "P25", "P50"] },
  5: { offence: "تأخر 31–60 دقيقة دون إذن", codes: ["P25", "P50", "P75", "D1"] },
  7: { offence: "تأخر أكثر من ساعة دون إذن", codes: ["W", "D1", "D2", "D3"] },
  9: { offence: "انصراف مبكر أكثر من 15 دقيقة دون إذن", codes: ["P10", "P25", "P50", "D1"] },
  12: { offence: "غياب يوم دون إذن أو عذر", codes: ["D2", "D3", "D4", "PROMO"] },
};
const LABEL: Record<string, string> = {
  W: "إنذار كتابي",
  P5: "حسم 5% من الأجر اليومي",
  P10: "حسم 10% من الأجر اليومي",
  P15: "حسم 15% من الأجر اليومي",
  P20: "حسم 20% من الأجر اليومي",
  P25: "حسم 25% من الأجر اليومي",
  P50: "حسم 50% من الأجر اليومي",
  P75: "حسم 75% من الأجر اليومي",
  D1: "حسم يوم",
  D2: "حسم يومين",
  D3: "حسم 3 أيام",
  D4: "حسم 4 أيام",
  D5: "حسم 5 أيام",
  PROMO: "حرمان من الترقية أو حسم 5 أيام",
};
const TOL = 20;

export const dailyWage = (e: any) =>
  [e.salary, e.housing, e.transport, e.otherAllow].reduce((t: number, v: any) => t + (+v || 0), 0) /
  30;

export function penaltyAmount(code: string, e: any) {
  const daily = dailyWage(e);
  const pct = code.match(/^P(\d+)$/);
  if (pct) return Math.round(daily * (+pct[1]! / 100) * 100) / 100;
  const days = code.match(/^D(\d)$/);
  if (days) return Math.round(daily * +days[1]! * 100) / 100;
  if (code === "PROMO") return Math.round(daily * 5 * 100) / 100;
  return 0;
}

export function itemFor(r: any): number[] {
  const out: number[] = [];
  if (r.absent) {
    if (r.needs) out.push(12);
    return out;
  }
  const lateOk = r.appr && r.appr.late;
  if (!lateOk && r.late > TOL) out.push(r.late <= 30 ? 3 : r.late <= 60 ? 5 : 7);
  const earlyOk = r.appr && r.appr.early;
  if (!earlyOk && r.early > TOL) out.push(9);
  return out;
}

export function suggestPenalties(rows: any[]): Suggestion[] {
  const sorted = [...rows].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  const seen: Record<string, number> = {};
  const out: Suggestion[] = [];
  for (const r of sorted) {
    for (const item of itemFor(r)) {
      const k = `${r.e.id}|${item}`;
      const step = Math.min(4, (seen[k] = (seen[k] || 0) + 1));
      const code = ITEMS[item]!.codes[step - 1]!;
      out.push({
        key: `${r.e.id}|${r.d}|${item}`,
        e: r.e,
        d: r.d,
        item,
        step,
        code,
        offence: ITEMS[item]!.offence,
        penalty: LABEL[code] || code,
        amount: penaltyAmount(code, r.e),
      });
    }
  }
  return out;
}
