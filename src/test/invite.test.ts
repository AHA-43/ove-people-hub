import { describe, expect, it } from "vitest";
import { inviteText, langOf, waLink } from "@/lib/invite";

describe("invite", () => {
  it("picks the employee's language from nationality", () => {
    expect(langOf("بنجلاديشي")).toBe("bn");
    expect(langOf("نيبالي")).toBe("ne");
    expect(langOf("سعودي")).toBe("ar");
    expect(langOf("غير سعودي")).toBe("en");
  });
  it("normalises Saudi numbers for WhatsApp", () => {
    expect(waLink("0508743052", "x")).toContain("wa.me/966508743052");
    expect(waLink("+966 50 874 30 52", "x")).toContain("wa.me/966508743052");
    expect(waLink("966 0508743052", "x")).toContain("wa.me/966508743052");
  });
  it("includes the email and an Arabic copy for non-Arabic speakers", () => {
    const t = inviteText({ name: "سيام", nat: "بنجلاديشي", email: "a@b.com", nameEn: "SIAM" });
    expect(t).toContain("a@b.com");
    expect(t).toContain("SIAM");
    expect(t).toContain("مرحباً سيام");
  });
});
