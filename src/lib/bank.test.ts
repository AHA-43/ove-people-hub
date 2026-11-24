import { describe, expect, it } from "vitest";
import { bankFile, ibanBankName, ibanOk } from "./bank";

// A well-known valid Saudi test IBAN (Al Rajhi, bank code 80).
const GOOD = "SA0380000000608010167519";
describe("iban", () => {
  it("accepts a valid Saudi IBAN, with spaces and lowercase", () => {
    expect(ibanOk(GOOD)).toBe(true);
    expect(ibanOk("sa03 8000 0000 6080 1016 7519")).toBe(true);
  });
  it("rejects wrong checksum, length and country", () => {
    expect(ibanOk("SA0480000000608010167519")).toBe(false);
    expect(ibanOk("SA03800000006080101675")).toBe(false);
    expect(ibanOk("GB82WEST12345698765432")).toBe(false);
    expect(ibanOk("")).toBe(false);
  });
  it("names the bank from the code", () => expect(ibanBankName(GOOD)).toBe("الراجحي"));
});
describe("bank file", () => {
  const L = (id: string, iban: string, net: number) => ({ e: { id, name: id, iban, iqNo: "1" }, gross: net, basic: net, housing: 0, transport: 0, other: 0, absenceDed: 0, advance: 0, penalties: 0, gosi: 0, net });
  it("only puts employees with a valid IBAN in the file and lists the rest", () => {
    const r = bankFile("2026-11", [L("a", GOOD, 3000), L("b", "", 2000), L("c", GOOD, 0)]);
    expect(r.ok.map((l) => l.e.id)).toEqual(["a"]);
    expect(r.bad.map((l) => l.e.id)).toEqual(["b"]);
    expect(r.rows.at(-1)![10]).toBe(3000);
  });
});
