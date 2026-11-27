/** Social insurance (GOSI) shares for the monthly report. Insurable wage = basic + housing, capped at 45,000.
 *  Saudis: employee 9.75% (9% annuities + 0.75% SANED), employer 11.75% (9% + 2% occupational hazards + 0.75% SANED).
 *  Non-Saudis: employer 2% (occupational hazards) only. `gosi === false` marks someone not registered (owner / partner).
 *  Rates are the published ones as understood today; the report is for the accountant to confirm, not an official filing. */
export const GOSI_CAP = 45000;
const r2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => (Number.isFinite(+(v as number)) ? +(v as number) : 0);

export function insurableWage(e: any) {
  return Math.min(GOSI_CAP, num(e.salary) + num(e.housing));
}
export function gosiShares(e: any) {
  const wage = insurableWage(e);
  if (e.gosi === false) return { wage, employee: 0, employer: 0, total: 0 };
  const saudi = e.nat === "سعودي";
  const employee = saudi ? r2(wage * 0.0975) : 0;
  const employer = r2(wage * (saudi ? 0.1175 : 0.02));
  return { wage, employee, employer, total: r2(employee + employer) };
}
