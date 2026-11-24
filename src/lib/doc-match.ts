/* eslint-disable @typescript-eslint/no-explicit-any -- employee records are untyped (engine port) */
import { hintFor } from "./engine";

export type DocKind = "iqama" | "passport" | "contract" | "health" | "other";

/** Arabic-friendly comparison: no extension, diacritics or letter variants; separators become spaces. */
export const normName = (s: string) =>
  String(s || "")
    .replace(/\.[A-Za-z0-9]{2,5}$/, "")
    .replace(/[ً-ٟـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .toLowerCase()
    .replace(/[^a-z0-9؀-ۿ]+/g, " ")
    .trim();

/** What kind of document a file is, from words in its name. */
export function guessKind(fileName: string): DocKind {
  const n = normName(fileName);
  if (/(^| )(عقد|عقود|contract)( |$)/.test(n)) return "contract";
  if (/(^| )(اقامه|اقامة|iqama|iqamah|residence|id)( |$)/.test(n)) return "iqama";
  if (/(^| )(جواز|passport)( |$)/.test(n)) return "passport";
  if (/(شهاده صحيه|بطاقه صحيه|صحيه|health|medical)/.test(n)) return "health";
  return "other";
}

/** The employee a file belongs to: name words (or the transliteration hints, or the employee id) found in the file name.
 *  Returns null when nothing matches or two employees match equally well, so the owner picks it by hand. */
export function guessEmployee(fileName: string, emps: any[]): string | null {
  const toks = normName(fileName).split(" ").filter(Boolean);
  if (!toks.length) return null;
  const set = new Set(toks);
  const hinted = new Set<string>();
  for (const t of toks) {
    const h = hintFor(t, "");
    if (h) hinted.add(h);
  }
  // Most matched name words wins; two employees matching equally well (same first name) is "can't tell".
  let best: string | null = null, bh = 0, bs = 0, tie = false;
  for (const e of emps) {
    if (set.has(String(e.id).toLowerCase()) && String(e.id).length >= 3) return e.id; // exact id in the file name
    const nameToks = normName(e.name).split(" ").filter((x) => x.length >= 2);
    if (!nameToks.length) continue;
    const hit = nameToks.filter((x) => set.has(x)).length + (hinted.has(e.name) ? nameToks.length : 0);
    const sc = Math.min(1, hit / nameToks.length);
    if (sc < 0.5) continue;
    if (hit > bh) { bh = hit; bs = sc; best = e.id; tie = false; } else if (hit === bh && hit > 0) tie = true;
  }
  return best && bs >= 0.5 && !tie ? best : null;
}
