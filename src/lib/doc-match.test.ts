import { describe, expect, it } from "vitest";
import { guessEmployee, guessKind, normName } from "./doc-match";

const emps = [
  { id: "e10", name: "سيام" },
  { id: "e12", name: "رقيب" },
  { id: "n04", name: "عبدالرحمن الزرعة" },
  { id: "m3", name: "عبدالرحمن" },
  { id: "e23", name: "تامن" },
];
describe("normName", () => {
  it("drops the extension and unifies Arabic letters", () => expect(normName("إقامة_رقيب.pdf")).toBe("اقامه رقيب"));
});
describe("guessKind", () => {
  it.each([
    ["عقد سيام.pdf", "contract"], ["contract-rakib.pdf", "contract"], ["اقامة تامن.jpg", "iqama"], ["إقامة.png", "iqama"],
    ["iqama_siam.pdf", "iqama"], ["جواز سفر.pdf", "passport"], ["passport.jpg", "passport"], ["شهادة صحية رقيب.pdf", "health"],
    ["health cert.pdf", "health"], ["scan0001.pdf", "other"],
  ])("%s → %s", (f, k) => expect(guessKind(f as string)).toBe(k));
});
describe("guessEmployee", () => {
  it("matches by name in the file name", () => {
    expect(guessEmployee("عقد سيام.pdf", emps)).toBe("e10");
    expect(guessEmployee("اقامة_تامن.jpg", emps)).toBe("e23");
  });
  it("matches by the English hint (rakib → رقيب)", () => expect(guessEmployee("contract rakib.pdf", emps)).toBe("e12"));
  it("matches by employee id", () => expect(guessEmployee("e23-iqama.pdf", emps)).toBe("e23"));
  it("prefers the fuller name over a shorter one", () => expect(guessEmployee("عقد عبدالرحمن الزرعة.pdf", emps)).toBe("n04"));
  it("returns null when it cannot tell", () => {
    expect(guessEmployee("scan0001.pdf", emps)).toBeNull();
    expect(guessEmployee("عقد عبدالرحمن.pdf", emps)).toBeNull(); // m3 and n04 both contain it
  });
});
