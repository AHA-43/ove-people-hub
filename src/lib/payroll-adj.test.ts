import { describe, expect, it } from "vitest";
import { applyAdj, payrollLine, advanceInstallment, gosiOf } from "@/components/ove/screens/payroll";

const emp = { salary: 3000, housing: 500, transport: 0, otherAllow: 0, nat: "سعودي" };

describe("payroll adjustments", () => {
  const base = payrollLine(emp, 2, 100, 50);
  it("without overrides the automatic figures stand", () => {
    const l = applyAdj(base, undefined);
    expect(l.net).toBe(base.net);
    expect(l.adj).toBe(false);
  });
  it("overriding a component recomputes gross, absence deduction and net", () => {
    const l = applyAdj(base, { basic: 4000 });
    expect(l.gross).toBe(4500);
    expect(l.absenceDed).toBe(300); // 4500 / 30 * 2
    expect(l.net).toBe(Math.round((4500 - 300 - 100 - 50 - gosiOf(emp)) * 100) / 100);
    expect(l.adj).toBe(true);
  });
  it("an explicit net wins over the arithmetic", () => {
    expect(applyAdj(base, { net: 1234.5 }).net).toBe(1234.5);
  });
  it("the extra deduction lowers the net", () => {
    expect(applyAdj(base, { otherDed: 100 }).net).toBe(Math.round((base.net - 100) * 100) / 100);
  });
});

describe("advance installments", () => {
  const adv = { emp_id: "x", amount: 1500, months: 3, status: "approved", decided_at: "2026-10-05T10:00:00Z" };
  it("starts the month after approval and runs for N months", () => {
    expect(advanceInstallment(adv, "2026-10")).toBe(0);
    expect(advanceInstallment(adv, "2026-11")).toBe(500);
    expect(advanceInstallment(adv, "2027-01")).toBe(500);
    expect(advanceInstallment(adv, "2027-02")).toBe(0);
  });
  it("ignores advances that are not approved", () => {
    expect(advanceInstallment({ ...adv, status: "pending" }, "2026-11")).toBe(0);
  });
});
