import { describe, expect, it } from "vitest";
import { endOfService, resignationFactor, serviceLabel } from "@/lib/eos";

describe("end of service (Saudi Labor Law arts. 84/85)", () => {
  const e = { start: "2020-01-01", salary: 3000, housing: 750, transport: 250 };
  it("half a month per year for the first five years", () => {
    const r = endOfService(e, "2023-01-01")!; // 1096 days ≈ 3.003 years
    expect(r.wage).toBe(4000);
    expect(r.full).toBeCloseTo(4000 * 0.5 * (1096 / 365), 1);
    expect(r.resignation).toBeCloseTo(r.full / 3, 1);
  });
  it("a full month per year after five years", () => {
    const r = endOfService({ ...e, start: "2015-01-01" }, "2023-01-02")!; // 2923 days ≈ 8.008 years
    const y = 2923 / 365;
    expect(r.full).toBeCloseTo(4000 * (2.5 + (y - 5)), 1);
    expect(r.factor).toBeCloseTo(2 / 3);
  });
  it("resignation thresholds", () => {
    expect(resignationFactor(1.99)).toBe(0);
    expect(resignationFactor(2)).toBeCloseTo(1 / 3);
    expect(resignationFactor(5)).toBeCloseTo(2 / 3);
    expect(resignationFactor(10)).toBe(1);
  });
  it("unpaid leave is not service; missing start date gives no result", () => {
    expect(endOfService(e, "2021-01-01", 30)!.days).toBe(366 - 30);
    expect(endOfService({ salary: 1 }, "2021-01-01")).toBeNull();
  });
  it("labels service length in Arabic", () => {
    expect(serviceLabel(400)).toBe("سنة وشهر");
    expect(serviceLabel(10)).toBe("أقل من شهر");
  });
});
