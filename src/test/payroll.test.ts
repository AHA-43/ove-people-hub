import { describe, expect, it } from "vitest";
import { advanceInstallment, payrollLine } from "@/components/ove/screens/payroll";

describe("payroll", () => {
  it("deducts absence days at gross / 30 and the advance installment", () => {
    const l = payrollLine({ salary: 1500, housing: 300, transport: 150, otherAllow: 50 }, 2, 250);
    expect(l.gross).toBe(2000);
    expect(l.absenceDed).toBe(133.33);
    expect(l.net).toBe(1616.67);
  });
  it("also deducts approved penalties", () => {
    const l = payrollLine({ salary: 3000 }, 0, 0, 100);
    expect(l.penalties).toBe(100);
    expect(l.net).toBe(2900);
  });
  it("starts advance installments the month after approval, for the agreed months", () => {
    const a = {
      emp_id: "e1",
      amount: "1500",
      months: 3,
      status: "approved",
      decided_at: "2026-11-20T10:00:00Z",
    };
    expect(advanceInstallment(a, "2026-11")).toBe(0);
    expect(advanceInstallment(a, "2026-12")).toBe(500);
    expect(advanceInstallment(a, "2027-02")).toBe(500);
    expect(advanceInstallment(a, "2027-03")).toBe(0);
    expect(advanceInstallment({ ...a, status: "pending" }, "2026-12")).toBe(0);
  });
});

describe("GOSI (social insurance)", () => {
  it("deducts 9.75% of basic + housing for Saudis, matching Foodics (4,000 → 3,610)", () => {
    const l = payrollLine({ nat: "سعودي", salary: 4000 }, 0, 0);
    expect(l.gosi).toBe(390);
    expect(l.net).toBe(3610);
    expect(payrollLine({ nat: "سعودي", salary: 3000 }, 0, 0).net).toBe(2707.5);
  });
  it("skips non-Saudis and people marked as not registered", () => {
    expect(payrollLine({ nat: "بنجلاديشي", salary: 1000, housing: 200 }, 0, 0).gosi).toBe(0);
    expect(payrollLine({ nat: "سعودي", salary: 6000, otherAllow: 3000, gosi: false }, 0, 0).net).toBe(9000);
  });
});

import { parseLatLng } from "@/components/ove/screens/app-punch";
describe("Branch location from a Google Maps link", () => {
  it("reads common link and text formats", () => {
    expect(parseLatLng("https://www.google.com/maps/@25.38331,49.58662,17z")).toEqual([25.38331, 49.58662]);
    expect(parseLatLng("https://maps.google.com/?q=25.38331,49.58662")).toEqual([25.38331, 49.58662]);
    expect(parseLatLng("https://www.google.com/maps/place/OVE/data=!3d25.3833!4d49.5866")).toEqual([25.3833, 49.5866]);
    expect(parseLatLng("25.3833, 49.5866")).toEqual([25.3833, 49.5866]);
    expect(parseLatLng("https://maps.app.goo.gl/abc")).toBeNull();
  });
});
