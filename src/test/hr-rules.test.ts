import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/store", () => ({ save: vi.fn(), loadAll: vi.fn() }));
import {
  setS,
  normalizeState,
  S,
  TODAY,
  addD,
  analyze,
  shiftOn,
  shiftTimes,
  assignPunches,
  cellOf,
  genRotation,
  dstat,
  h2g,
  monthRows,
  buildEnt,
  wzAnalyze,
  wzCommit,
  readSheet,
} from "@/lib/engine";
import { unlockedDates, summarize, leaveDays, healthAlert, iqamaAlert } from "@/lib/hr";
const employee = () => ({
  id: "e1",
  name: "موظف اختبار",
  cat: "موظف فرع",
  branch: "فرع الروضة",
  code: "1",
  codeDev: "فرع الروضة",
  nat: "غير سعودي",
  status: "active",
  shiftIn: "06:00",
  shiftOut: "14:00",
  restDay: "",
  grace: "",
  hist: [],
});
beforeEach(() => setS(normalizeState({ emps: [employee()] })));
describe("Reference attendance rules", () => {
  it("reads Arabic names from UTF-8 attendance CSV files without a BOM", async () => {
    const file = new File(["id,name,1,2,3,4,5\n1,موظف اختبار,06:00 14:00,,,,"], "attendance.csv", { type: "text/csv" });
    const rows = await readSheet(file);
    expect(rows[1]?.[1]).toBe("موظف اختبار");
    expect(rows[1]?.[2]).toBe("06:00 14:00");
  });
  it("uses the 15 minute grace only for entry, never for exit", () => {
    const r = analyze(S.emps[0], "2026-11-01", { p: ["2026-11-01T06:20", "2026-11-01T13:55"] });
    expect(r.late).toBe(20);
    expect(r.over).toBe(5);
    expect(r.early).toBe(5);
  });
  it("tolerates up to 20 minutes early exit with a note, flags anything longer", () => {
    const e = S.emps[0];
    const small = analyze(e, "2026-11-01", { p: ["2026-11-01T06:00", "2026-11-01T13:45"] });
    expect(small.needs).toBe(false);
    expect(small.info.join()).toContain("ضمن السماح");
    const big = analyze(e, "2026-11-01", { p: ["2026-11-01T06:00", "2026-11-01T13:30"] });
    expect(big.flags).toContain("خروج مبكر بدون موافقة مسجلة");
  });
  it("deducts only a documented 5–120 minute break", () => {
    const e = S.emps[0],
      d = "2026-11-01";
    const undoc = analyze(e, d, { p: [d + "T06:00", d + "T14:00"] });
    expect(undoc.work).toBe(480);
    const doc = analyze(e, d, { p: [d + "T06:00", d + "T10:00", d + "T10:30", d + "T14:00"] });
    expect(doc.work).toBe(450);
    expect(doc.brDoc).toBe(true);
    const invalid = analyze(e, d, { p: [d + "T06:00", d + "T10:00", d + "T12:01", d + "T14:00"] });
    expect(invalid.work).toBe(480);
    expect(invalid.brDoc).toBe(false);
  });
  it("assigns overnight exit to the preceding shift day", () => {
    const e = { ...employee(), shiftIn: "17:00", shiftOut: "05:00" };
    S.emps = [e];
    expect(shiftTimes("2026-11-01", shiftOn(e, "2026-11-01")).E0.getDate()).toBe(2);
    expect(
      (assignPunches(e, [new Date("2026-11-02T05:00")]).res as Record<string, string[]>)[
        "2026-11-01"
      ],
    ).toEqual(["2026-11-02T05:00"]);
  });
  it("resolves roster, dated history, weekday override, then base shift", () => {
    const e = S.emps[0],
      d = "2026-11-01";
    e.dow = { 0: { in: "07:00", out: "15:00" } };
    expect(shiftOn(e, d)?.in).toBe("07:00");
    e.hist = [{ from: d, in: "08:00", out: "16:00" }];
    expect(shiftOn(e, d)?.in).toBe("08:00");
    S.roster["e1|" + d] = { t: "shift", in: "09:00", out: "17:00" };
    expect(shiftOn(e, d)?.in).toBe("09:00");
  });
  it("prioritizes explicit roster, leave, weekly rest, then shift", () => {
    const e = S.emps[0],
      d = "2026-11-01";
    e.restDay = "0";
    expect(cellOf(e, d)?.t).toBe("off");
    S.leaves = [{ emp: e.id, from: d, to: d, type: "سنوية" }];
    expect(cellOf(e, d)?.t).toBe("leave");
    S.roster["e1|" + d] = { t: "shift", in: "06:00", out: "14:00" };
    expect(cellOf(e, d)?.t).toBe("shift");
  });
  it("flags one punch as low confidence with a missing exit", () => {
    const r = analyze(S.emps[0], "2026-11-01", { p: ["2026-11-01T06:00"] });
    expect(r.outT).toBe(null);
    expect(r.conf).toBe("منخفضة");
    expect(r.needs).toBe(true);
  });
  it("deduplicates punches within two minutes during import", () => {
    const w: any = {
      month: "2026-11",
      dev: "فرع الروضة",
      det: { hi: 0, idCol: 0, nameCol: 1, deptCol: -1, dayCols: [{ col: 2, day: 1 }] },
      rows: [
        ["id", "name", "1"],
        ["1", "موظف اختبار", "06:00 06:02 14:00"],
      ],
    };
    buildEnt(w);
    wzAnalyze(w);
    expect(w.res.dups).toBe(1);
    expect(w.res.recs["e1|2026-11-01"]).toHaveLength(2);
  });
  it("keeps closed month imports unchanged", () => {
    S.closed["2026-11"] = {};
    const w: any = { month: "2026-11", res: { recs: {}, orph: [] } };
    expect(wzCommit(w)).toContain("مقفل");
    expect(S.att).toEqual({});
  });
  it("classifies missing working days as absence for review, without deductions", () => {
    S.months["2026-11"] = {};
    S.att["e1|2026-11-01"] = {
      e: "e1",
      d: "2026-11-01",
      p: ["2026-11-01T06:00", "2026-11-01T14:00"],
    };
    // 2026-11-02 was imported (another employee punched), but e1 has no record that day.
    S.att["e9|2026-11-02"] = { e: "e9", d: "2026-11-02", p: ["2026-11-02T06:00"] };
    const r = monthRows("2026-11").find((r: any) => r.d === "2026-11-02" && r.e.id === "e1");
    if (!r) throw new Error("Expected an absence row for 2026-11-02");
    expect(r.status).toBe("غياب (للمراجعة)");
    expect(r.needs).toBe(true);
    expect(r.deduction).toBeUndefined();
  });
  it("makes up no absence days for someone who left, but keeps their recorded days", () => {
    S.emps = [employee(), { ...employee(), id: "e2", name: "موظف سابق", status: "inactive" }];
    S.months["2026-11"] = {};
    S.att["e1|2026-11-01"] = { e: "e1", d: "2026-11-01", p: ["2026-11-01T06:00", "2026-11-01T14:00"] };
    S.att["e2|2026-11-01"] = { e: "e2", d: "2026-11-01", p: ["2026-11-01T06:00", "2026-11-01T14:00"] };
    S.att["e1|2026-11-04"] = { e: "e1", d: "2026-11-04", p: ["2026-11-04T06:00", "2026-11-04T14:00"] }; // imported up to the 4th
    const rows = monthRows("2026-11");
    expect(rows.filter((r: any) => r.e.id === "e2" && r.absent)).toHaveLength(0); // no invented absences (2nd, 3rd)
    expect(rows.filter((r: any) => r.e.id === "e2")).toHaveLength(1); // the recorded day stays
    expect(rows.filter((r: any) => r.e.id === "e1" && r.absent && r.needs).length).toBeGreaterThan(0); // an active employee still gets them
  });
  it("does not count days after the last imported fingerprint day as absences", () => {
    S.months["2026-11"] = {};
    S.att["e1|2026-11-01"] = { e: "e1", d: "2026-11-01", p: ["2026-11-01T06:00", "2026-11-01T14:00"] };
    const after = monthRows("2026-11").filter((r: any) => r.e.id === "e1" && r.d > "2026-11-01");
    expect(after).toHaveLength(0);
  });
});
describe("Documents and schedule", () => {
  it("gives nobody rest on a fifth Saturday", () => {
    S.emps = Array.from({ length: 4 }, (_, i) => ({ ...employee(), id: "e" + i }));
    genRotation(["e0", "e1", "e2", "e3"], 6, "2027-01", "2027-01");
    expect(Object.keys(S.roster)).toHaveLength(4);
    expect(Object.keys(S.roster).some((k) => k.endsWith("2027-01-30"))).toBe(false);
  });
  it("converts the verified health-certificate Hijri dates", () => {
    expect(h2g("1448/11/09")).toBe("2027-04-16");
    expect(h2g("1448/03/16")).toBe("2026-08-29");
  });
  it("uses expiry boundaries of 30 and 60 days", () => {
    expect(dstat(addD(TODAY, -1)).c).toBe("t-r");
    expect(dstat(addD(TODAY, 30)).c).toBe("t-o");
    expect(dstat(addD(TODAY, 60)).c).toBe("t-y");
    expect(dstat(addD(TODAY, 61)).c).toBe("t-g");
    expect(dstat("").c).toBe("t-o");
  });
  it("alerts health certificates within 60 days including missing", () => {
    expect(healthAlert({ hcEnd: "date" }, 60)).toBe(true);
    expect(healthAlert({ hcEnd: "date" }, 61)).toBe(false);
    expect(healthAlert({}, 999)).toBe(true);
  });
  it("alerts iqamas within 90 days including missing", () => {
    expect(iqamaAlert({ iqEnd: "date" }, 90)).toBe(true);
    expect(iqamaAlert({ iqEnd: "date" }, 91)).toBe(false);
    expect(iqamaAlert({}, 999)).toBe(true);
  });
  it("locks dates in a closed month, including import spillover", () => {
    expect(unlockedDates({ closed: { "2026-11": {} } }, ["2026-11-01"])).toBe(false);
    expect(unlockedDates({ closed: { "2026-11": {} } }, ["2026-12-01"])).toBe(true);
    expect(unlockedDates({ closed: { "2026-11": {} } }, ["2026-11-30", "2026-12-01"])).toBe(false);
  });
  it("counts inclusive annual leave days", () => {
    expect(leaveDays("2026-11-01", "2026-11-03")).toBe(3);
  });
  it("summarizes work, late, early and review counts per employee", () => {
    const x = summarize([
      { e: employee(), work: 450, presence: 480, late: 20, over: 5, early: 5, needs: true },
      { e: employee(), absent: true, needs: true },
    ])[0];
    expect(x.days).toBe(1);
    expect(x.absent).toBe(1);
    expect(x.work).toBe(450);
    expect(x.lateDays).toBe(1);
    expect(x.over).toBe(5);
    expect(x.earlyDays).toBe(1);
    expect(x.exceptions).toBe(2);
  });
});
