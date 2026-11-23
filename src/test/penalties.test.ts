import { describe, expect, it } from "vitest";
import { penaltyAmount, suggestPenalties } from "@/lib/penalties";

const e = { id: "e1", salary: 2400, housing: 600, transport: 0, otherAllow: 0 }; // daily wage 100
const row = (d: string, x: object) => ({
  e,
  d,
  late: 0,
  early: 0,
  absent: false,
  needs: false,
  appr: null,
  ...x,
});

describe("penalty suggestions", () => {
  it("ignores lateness and early exit within the 20-minute tolerance", () => {
    expect(suggestPenalties([row("2026-11-01", { late: 18, early: 20 })])).toHaveLength(0);
  });
  it("escalates repeated lateness within the month", () => {
    const s = suggestPenalties([
      row("2026-11-03", { late: 25 }),
      row("2026-11-01", { late: 22 }),
      row("2026-11-05", { late: 45 }),
    ]);
    expect(s.map((x) => [x.d, x.item, x.step, x.code])).toEqual([
      ["2026-11-01", 3, 1, "P10"],
      ["2026-11-03", 3, 2, "P15"],
      ["2026-11-05", 5, 1, "P25"],
    ]);
    expect(s[0]!.amount).toBe(10);
  });
  it("suggests the absence item only for unexcused absences, and skips approved cases", () => {
    expect(suggestPenalties([row("2026-11-02", { absent: true, needs: true })])[0]!.code).toBe("D2");
    expect(suggestPenalties([row("2026-11-02", { absent: true, needs: false })])).toHaveLength(0);
    expect(
      suggestPenalties([row("2026-11-02", { early: 40, appr: { early: true } })]),
    ).toHaveLength(0);
  });
  it("prices day and percentage penalties from the daily wage", () => {
    expect(penaltyAmount("D2", e)).toBe(200);
    expect(penaltyAmount("P25", e)).toBe(25);
    expect(penaltyAmount("W", e)).toBe(0);
  });
});
