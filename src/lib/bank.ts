/* eslint-disable @typescript-eslint/no-explicit-any -- employee records are untyped (engine port) */
import * as XLSX from "xlsx";
import { downloadFile } from "@/components/ove/ui";

/** Saudi IBAN: SA + 2 check digits + 22 digits (24 chars), mod-97 valid. */
export function ibanClean(v: unknown) {
  return String(v ?? "").replace(/\s+/g, "").toUpperCase();
}
export function ibanOk(v: unknown) {
  const s = ibanClean(v);
  if (!/^SA\d{22}$/.test(s)) return false;
  const r = s.slice(4) + s.slice(0, 4);
  let rem = 0;
  for (const ch of r) rem = (rem * (/\d/.test(ch) ? 10 : 100) + (/\d/.test(ch) ? +ch : ch.charCodeAt(0) - 55)) % 97;
  return rem === 1;
}
const BANKS: Record<string, string> = {
  "05": "الإنماء", "10": "الأهلي السعودي", "15": "البلاد", "20": "الرياض", "30": "العربي الوطني",
  "45": "ساب", "55": "السعودي الفرنسي", "60": "الجزيرة", "65": "السعودي للاستثمار", "80": "الراجحي",
};
export const ibanBankCode = (v: unknown) => ibanClean(v).slice(4, 6);
export const ibanBankName = (v: unknown) => BANKS[ibanBankCode(v)] || "";

type Line = { e: any; gross: number; basic: number; housing: number; transport: number; other: number; absenceDed: number; advance: number; penalties: number; gosi: number; net: number };

/** Bank salary-transfer sheet. Banks differ in their exact templates (SARIE / Mudad), so this holds the standard fields
 *  every one of them asks for; employees without a valid IBAN are listed separately and never put in the file. */
export function bankFile(month: string, lines: Line[]) {
  const ok = lines.filter((l) => l.net > 0 && ibanOk(l.e.iban));
  const bad = lines.filter((l) => l.net > 0 && !ibanOk(l.e.iban));
  const rows: any[][] = [["رقم الموظف", "اسم الموظف", "رقم الهوية/الإقامة", "الآيبان", "رمز البنك", "البنك", "الراتب الأساسي", "بدل السكن", "بدلات أخرى", "الخصومات", "صافي الراتب", "الوصف"]];
  for (const l of ok)
    rows.push([l.e.id, l.e.name, l.e.iqNo || "", ibanClean(l.e.iban), ibanBankCode(l.e.iban), ibanBankName(l.e.iban), l.basic, l.housing, l.transport + l.other, +(l.absenceDed + l.advance + l.penalties + l.gosi).toFixed(2), l.net, `راتب ${month}`]);
  rows.push(["", "الإجمالي", "", "", "", "", "", "", "", "", +ok.reduce((t, l) => t + l.net, 0).toFixed(2), ""]);
  return { rows, ok, bad };
}
export function downloadBankFile(month: string, lines: Line[]) {
  const { rows } = bankFile(month, lines);
  downloadFile(`ove-bank-salaries-${month}.csv`, "﻿" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n"), "text/csv;charset=utf-8");
}

/** One workbook for the accountant: payroll, attendance summary, advances, penalties. */
export function downloadAccountantBook(month: string, sheets: { name: string; rows: any[][] }[]) {
  const wb = XLSX.utils.book_new();
  for (const s of sheets) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s.rows), s.name.slice(0, 31));
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  downloadFile(`ove-accountant-${month}.xlsx`, out, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}
