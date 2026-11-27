import { describe, expect, it } from "vitest";
import { gosiShares, insurableWage } from "./gosi";

describe("gosi shares", () => {
  it("Saudi: 9.75% employee and 11.75% employer on basic + housing", () => {
    const g = gosiShares({ nat: "سعودي", salary: 3000, housing: 500 });
    expect(g.wage).toBe(3500);
    expect(g.employee).toBe(341.25);
    expect(g.employer).toBe(411.25);
    expect(g.total).toBe(752.5);
  });
  it("non-Saudi: employer pays 2% only", () => {
    const g = gosiShares({ nat: "بنجلاديشي", salary: 1000, housing: 0 });
    expect(g.employee).toBe(0);
    expect(g.employer).toBe(20);
  });
  it("caps the wage at 45,000", () => {
    expect(insurableWage({ salary: 60000, housing: 5000 })).toBe(45000);
  });
  it("someone marked not registered pays nothing", () => {
    expect(gosiShares({ nat: "سعودي", salary: 6000, gosi: false }).total).toBe(0);
  });
});
