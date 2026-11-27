/** Overtime estimate from attendance: minutes worked past the end of the shift, counted only on days where it is a real
 *  stay (>= MIN_DAY minutes), paid at the hourly wage + 50% (Saudi labour law art. 107). Hourly wage = basic / 30 / 8.
 *  This is an estimate shown to the owner; nothing is added to payroll automatically. */
export const OT_MIN_DAY = 30;
export const OT_RATE = 1.5;

export function overtimeMinutes(rows: { e?: { id?: string }; extra?: number }[], empId: string, minDay = OT_MIN_DAY) {
  return rows.reduce((t, r) => (r.e?.id === empId && (r.extra || 0) >= minDay ? t + (r.extra || 0) : t), 0);
}

export function overtimePay(minutes: number, basic: number) {
  const hourly = basic / 30 / 8;
  return Math.round((minutes / 60) * hourly * OT_RATE * 100) / 100;
}
