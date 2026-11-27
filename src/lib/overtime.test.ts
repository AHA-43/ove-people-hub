import { describe, expect, it } from "vitest";
import { overtimeMinutes, overtimePay } from "./overtime";

describe("overtime", () => {
  const rows = [
    { e: { id: "a" }, extra: 45 },
    { e: { id: "a" }, extra: 10 }, // too short to count
    { e: { id: "a" }, extra: 90 },
    { e: { id: "b" }, extra: 120 },
    { e: { id: "a" } },
  ];
  it("counts only real stays of the right employee", () => {
    expect(overtimeMinutes(rows, "a")).toBe(135);
    expect(overtimeMinutes(rows, "b")).toBe(120);
    expect(overtimeMinutes(rows, "zzz")).toBe(0);
  });
  it("pays hourly wage + 50%", () => {
    // basic 3000 -> hourly 12.5 -> 2h at 150% = 37.5
    expect(overtimePay(120, 3000)).toBe(37.5);
    expect(overtimePay(0, 3000)).toBe(0);
    expect(overtimePay(60, 0)).toBe(0);
  });
});
