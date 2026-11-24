import { describe, expect, it } from "vitest";
import { mergePunches } from "./store";

const T = (h: string) => `2026-11-24T${h}`;
describe("mergePunches (3-way)", () => {
  it("keeps an app punch added on the server after the page loaded", () => {
    expect(mergePunches([T("08:00")], [T("08:00")], [T("08:00"), T("16:02")])).toEqual([T("08:00"), T("16:02")]);
  });
  it("keeps the owner's own added and removed punches", () => {
    expect(mergePunches([T("08:05")], [T("08:00")], [T("08:00")])).toEqual([T("08:05")]);
  });
  it("respects a punch cancelled on the server", () => {
    expect(mergePunches([T("08:00"), T("12:00")], [T("08:00"), T("12:00")], [T("08:00")])).toEqual([T("08:00")]);
  });
  it("works for a day that did not exist when the page loaded", () => {
    expect(mergePunches([T("09:00")], [], [T("15:11")])).toEqual([T("09:00"), T("15:11")]);
  });
});
