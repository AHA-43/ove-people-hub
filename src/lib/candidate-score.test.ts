import { describe, expect, it } from "vitest";
import { scoreOf } from "@/components/ove/screens/candidates";

const none = { s_exp: null, s_comm: null, s_look: null, s_skill: null, s_att: null };
describe("candidate score", () => {
  it("is null when nothing is rated", () => expect(scoreOf(none)).toBeNull());
  it("is 100 when everything is 5 and 20 when everything is 1", () => {
    expect(scoreOf({ s_exp: 5, s_comm: 5, s_look: 5, s_skill: 5, s_att: 5 })).toBe(100);
    expect(scoreOf({ s_exp: 1, s_comm: 1, s_look: 1, s_skill: 1, s_att: 1 })).toBe(20);
  });
  it("only counts what has been rated", () => expect(scoreOf({ ...none, s_exp: 4 })).toBe(80));
  it("weights experience above appearance", () => {
    expect(scoreOf({ ...none, s_exp: 5, s_look: 1 })).toBeGreaterThan(scoreOf({ ...none, s_exp: 1, s_look: 5 })!);
  });
});
