// @ts-nocheck
// Loads the owner's data from Lovable Cloud into the engine state S (reference shape),
// and persists changes by diffing S against the last saved snapshot.
import { readOnly } from "@/lib/readonly";
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { S, setS, normalizeState, setLogSink, refreshToday } from "./engine";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

let version = 0;
const listeners = new Set<() => void>();
export function bump() { version++; listeners.forEach((l) => l()); }
export function useStore() {
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => version, () => version);
  return S;
}

export let userEmail = "";
let auditSaving: Promise<void> = Promise.resolve();
setLogSink((a, d) => {
  const entry = S?.log?.at(-1);
  if (entry) entry.u = userEmail;
  auditSaving = auditSaving.catch(() => {}).then(async () => {
    const { error } = await supabase.from("audit_log").insert({ action: a, detail: d, user_email: userEmail });
    if (error) throw error;
  });
});

const EMP_KNOWN = ["id","code","codeDev","name","position","cat","branch","mgr","nat","natInferred","status","shiftIn","shiftOut","restDay","dow","grace","hist","bhist","ctype","start","end","annual","phone","notes","verify","hcNo","hcEnd","iqNo","iqEnd"];
const s = (v: any) => (v == null ? "" : String(v));
function empToRow(e: any, ord = 0): Row {
  const extra: Row = { _ord: ord };
  Object.keys(e).forEach((k) => { if (!EMP_KNOWN.includes(k)) extra[k] = e[k]; });
  return {
    id: e.id, code: s(e.code), code_device: s(e.codeDev), name: s(e.name), position: s(e.position), cat: s(e.cat),
    branch: s(e.branch), mgr: s(e.mgr), nationality: s(e.nat), nat_inferred: !!e.natInferred, status: s(e.status || "active"),
    shift_in: s(e.shiftIn), shift_out: s(e.shiftOut), rest_day: s(e.restDay), dow: e.dow || null, grace_minutes: s(e.grace),
    hist: e.hist || [], bhist: e.bhist || [], ctype: s(e.ctype), start_date: s(e.start), end_date: s(e.end),
    annual_leave: s(e.annual), phone: s(e.phone), notes: s(e.notes), verify: !!e.verify,
    hc_no: s(e.hcNo), hc_end: s(e.hcEnd), iq_no: s(e.iqNo), iq_end: s(e.iqEnd), extra,
  };
}
function rowToEmp(r: Row): any {
  const { _ord, ...ex } = r.extra || {};
  const e: any = {
    ...ex, _o: _ord ?? 0, id: r.id, code: r.code, codeDev: r.code_device, name: r.name, position: r.position, cat: r.cat,
    branch: r.branch, mgr: r.mgr, nat: r.nationality, natInferred: r.nat_inferred, status: r.status,
    shiftIn: r.shift_in, shiftOut: r.shift_out, restDay: r.rest_day, grace: r.grace_minutes, hist: r.hist || [],
    ctype: r.ctype, start: r.start_date, end: r.end_date, annual: r.annual_leave, phone: r.phone, notes: r.notes,
    verify: r.verify, hcNo: r.hc_no, hcEnd: r.hc_end, iqNo: r.iq_no, iqEnd: r.iq_end,
  };
  if (r.dow) e.dow = r.dow;
  if (r.bhist && r.bhist.length) e.bhist = r.bhist;
  return e;
}

type Coll = {
  table: string;
  pk: string[];
  rows: (st: any) => Record<string, Row>;
};
const split = (k: string) => k.split("|");
const COLLS: Coll[] = [
  { table: "employees", pk: ["id"], rows: (st) => Object.fromEntries(st.emps.map((e: any, i: number) => [e.id, empToRow(e, i)])) },
  { table: "attendance", pk: ["emp_id", "d"], rows: (st) => Object.fromEntries(Object.keys(st.att).map((k) => { const a = st.att[k]; return [k, { emp_id: split(k)[0], d: split(k)[1], punches: a.p || [], man: a.man || null, appr: a.appr || null }]; })) },
  { table: "roster", pk: ["emp_id", "d"], rows: (st) => Object.fromEntries(Object.keys(st.roster).map((k) => [k, { emp_id: split(k)[0], d: split(k)[1], cell: st.roster[k] }])) },
  { table: "overrides", pk: ["emp_id", "d"], rows: (st) => Object.fromEntries(Object.keys(st.ov).map((k) => [k, { emp_id: split(k)[0], d: split(k)[1], data: st.ov[k] }])) },
  { table: "leaves", pk: ["id"], rows: (st) => Object.fromEntries(st.leaves.map((l: any) => [l.id, { id: l.id, emp_id: l.emp, from_d: l.from, to_d: l.to, type: s(l.type), days: +l.days || 0, data: l }])) },
  { table: "aliases", pk: ["key"], rows: (st) => Object.fromEntries(Object.keys(st.alias).map((k) => [k, { key: k, emp_id: st.alias[k] }])) },
  { table: "orphan_punches", pk: ["emp_id", "p"], rows: (st) => Object.fromEntries(st.orph.map((o: any) => [o.e + "|" + o.p, { emp_id: o.e, p: o.p }])) },
  { table: "att_months", pk: ["month"], rows: (st) => Object.fromEntries(Object.keys(st.months).map((m) => [m, { month: m, data: st.months[m] }])) },
  { table: "raw_imports", pk: ["id"], rows: (st) => Object.fromEntries(st.raw.map((r: any) => [r.id, { id: r.id, file: r.file, month: r.month, dev: r.dev || "", at: r.at, rows: r.rows }])) },
  { table: "closed_months", pk: ["month"], rows: (st) => Object.fromEntries(Object.keys(st.closed).map((m) => { const c = st.closed[m]; return [m, { month: m, closed_at: c.at, by: c.by, summary: c }]; })) },
  { table: "schedule_pubs", pk: ["id"], rows: (st) => Object.fromEntries(st.pubs.map((p: any) => [p.id, { id: p.id, week: p.week, ver: p.ver, at: p.at, by: p.by, snap: p.snap }])) },
  { table: "settings", pk: [], rows: (st) => ({ cfg: { cfg: st.cfg, clog: st.clog } }) },
];

let shadow: Record<string, Record<string, string>> = {};
function snapshot(st: any) {
  const out: Record<string, Record<string, string>> = {};
  COLLS.forEach((c) => { const r = c.rows(st); out[c.table] = Object.fromEntries(Object.keys(r).map((k) => [k, JSON.stringify(r[k])])); });
  return out;
}

async function fetchAll(table: string, order?: string): Promise<Row[]> {
  const out: Row[] = []; const size = 1000;
  for (let from = 0; ; from += size) {
    let q = (supabase.from(table as any) as any).select("*").range(from, from + size - 1);
    if (order) q = q.order(order, { ascending: true });
    const { data, error } = await q;
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < size) break;
  }
  return out;
}

export let loaded = false;
export let loadedAt = 0;
export let workspaceOwnerId = "";
export function getWorkspaceOwnerId() {
  return workspaceOwnerId;
}
/** True when the screen holds changes that are not saved yet (used so a background refresh never throws them away). */
export function hasUnsaved() {
  if (!loaded) return false;
  const next = snapshot(S);
  return COLLS.some((c) => {
    const a = shadow[c.table] || {}, b = next[c.table] || {};
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length !== kb.length || kb.some((k) => a[k] !== b[k]);
  });
}
export async function loadAll() {
  refreshToday();
  const { data: u } = await supabase.auth.getUser();
  userEmail = u.user?.email || "";
  const [emps, att, ros, ov, lv, al, orph, mon, raw, cl, pubs, log, set] = await Promise.all([
    fetchAll("employees"), fetchAll("attendance"), fetchAll("roster"), fetchAll("overrides"), fetchAll("leaves"),
    fetchAll("aliases"), fetchAll("orphan_punches"), fetchAll("att_months"), fetchAll("raw_imports"),
    fetchAll("closed_months"), fetchAll("schedule_pubs", "ver"), fetchAll("audit_log", "id"), fetchAll("settings"),
  ]);
  workspaceOwnerId = emps[0]?.owner_id || set[0]?.owner_id || u.user?.id || "";
  const st: any = {
    emps: emps.map(rowToEmp).sort((a: any, b: any) => a._o - b._o).map(({ _o, ...e }: any) => e),
    att: Object.fromEntries(att.map((r) => [r.emp_id + "|" + r.d, { e: r.emp_id, d: r.d, p: r.punches || [], ...(r.man ? { man: r.man } : {}), ...(r.appr ? { appr: r.appr } : {}) }])),
    roster: Object.fromEntries(ros.map((r) => [r.emp_id + "|" + r.d, r.cell])),
    ov: Object.fromEntries(ov.map((r) => [r.emp_id + "|" + r.d, r.data])),
    leaves: lv.map((r) => ({ ...(r.data || {}), id: r.id, emp: r.emp_id, from: r.from_d, to: r.to_d, type: r.type, days: +r.days })),
    alias: Object.fromEntries(al.map((r) => [r.key, r.emp_id])),
    orph: orph.map((r) => ({ e: r.emp_id, p: r.p })),
    months: Object.fromEntries(mon.map((r) => [r.month, r.data])),
    raw: raw.map((r) => ({ id: r.id, file: r.file, month: r.month, dev: r.dev, at: r.at, rows: r.rows })).sort((a, b) => (a.at < b.at ? -1 : 1)),
    closed: Object.fromEntries(cl.map((r) => [r.month, r.summary || { at: r.closed_at, by: r.by }])),
    pubs: pubs.map((r) => ({ id: r.id, week: r.week, ver: r.ver, at: r.at, by: r.by, snap: r.snap })),
    log: log.map((r) => ({ t: r.t, a: r.action, d: r.detail, u: r.user_email })),
    cfg: set[0]?.cfg?.cfg, clog: set[0]?.cfg?.clog || set[0]?.clog || [],
  };
  normalizeState(st);
  setS(st);
  shadow = snapshot(st);
  loaded = true;
  loadedAt = Date.now();
  bump();
}

/** Punches can change on the server while this page is open (app punches, approved manual punches, HR cancelling an
 *  app punch). Before a day is saved, it is merged 3-way: what the server added or removed since the page loaded is kept,
 *  and the owner's own edits on top of it. The merged list is also put back in memory so the screen shows it. */
export function mergePunches(mine: string[], base: string[], server: string[]) {
  const b = new Set(base), sv = new Set(server);
  const removedOnServer = new Set(base.filter((x) => !sv.has(x)));
  const addedOnServer = server.filter((x) => !b.has(x));
  return [...new Set([...mine.filter((x) => !removedOnServer.has(x)), ...addedOnServer])].sort();
}
async function mergeServerPunches(ups: Row[], base: Record<string, string>) {
  const emps = [...new Set(ups.map((r) => r.emp_id as string))];
  const days = [...new Set(ups.map((r) => r.d as string))];
  const server: Record<string, string[]> = {};
  for (let i = 0; i < emps.length; i += 100) {
    const { data, error } = await (supabase.from("attendance" as any) as any).select("emp_id,d,punches").in("emp_id", emps.slice(i, i + 100)).in("d", days);
    if (error) throw error;
    for (const r of data || []) server[`${r.emp_id}|${r.d}`] = r.punches || [];
  }
  for (const r of ups) {
    const k = `${r.emp_id}|${r.d}`;
    if (!(k in server)) continue;
    const was = base[k] ? (JSON.parse(base[k]).punches as string[]) || [] : [];
    const merged = mergePunches((r.punches as string[]) || [], was, server[k]!);
    r.punches = merged;
    if (S.att[k]) S.att[k].p = merged;
  }
}

let saving: Promise<void> = Promise.resolve();
/** Persist all changes in S (like the reference save()). */
export function save(): Promise<void> {
  if (readOnly) return Promise.reject(new Error("وضع المشاهدة: التعديل غير متاح"));
  bump();
  saving = saving.catch(() => {}).then(async () => { await persist(); await auditSaving; }).catch((e) => { console.error("save failed", e?.message); throw e; });
  return saving;
}
async function persist() {
  const next = snapshot(S);
  for (const c of COLLS) {
    const a = shadow[c.table] || {}, b = next[c.table];
    const ups: Row[] = []; const dels: string[] = [];
    Object.keys(b).forEach((k) => { if (a[k] !== b[k]) ups.push(JSON.parse(b[k])); });
    Object.keys(a).forEach((k) => { if (!(k in b)) dels.push(k); });
    if (c.table === "settings") {
      if (ups.length) {
        const row = workspaceOwnerId ? { owner_id: workspaceOwnerId, cfg: ups[0] } : { cfg: ups[0] };
        const { error } = await supabase.from("settings").upsert(row as any, { onConflict: "owner_id" });
        if (error) throw error;
      }
      shadow[c.table] = b;
      continue;
    }
    const conflict = ["owner_id", ...c.pk].join(",");
    if (c.table === "attendance" && ups.length) {
      await mergeServerPunches(ups, a);
      for (const r of ups) b[`${r.emp_id}|${r.d}`] = JSON.stringify(r);
    }
    const rowsToUpsert = workspaceOwnerId ? ups.map((r) => ({ owner_id: workspaceOwnerId, ...r })) : ups;
    for (let i = 0; i < rowsToUpsert.length; i += 400) {
      const { error } = await (supabase.from(c.table as any) as any).upsert(rowsToUpsert.slice(i, i + 400), { onConflict: conflict });
      if (error) throw error;
    }
    if (dels.length) {
      if (c.pk.length === 1) {
        for (let i = 0; i < dels.length; i += 200) {
          const { error } = await (supabase.from(c.table as any) as any).delete().in(c.pk[0], dels.slice(i, i + 200));
          if (error) throw error;
        }
      } else {
        // group by first key column
        const groups: Record<string, string[]> = {};
        dels.forEach((k) => { const i = k.indexOf("|"); (groups[k.slice(0, i)] ||= []).push(k.slice(i + 1)); });
        for (const g of Object.keys(groups)) {
          const vals = groups[g];
          for (let i = 0; i < vals.length; i += 200) {
            const { error } = await (supabase.from(c.table as any) as any).delete().eq(c.pk[0], g).in(c.pk[1], vals.slice(i, i + 200));
            if (error) throw error;
          }
        }
      }
    }
    shadow[c.table] = b;
  }
}

/** Replace all data with a state object in the ove-hr-data.json format. */
export async function replaceAll(json: any) {
  const st = normalizeState(JSON.parse(JSON.stringify(json)));
  const oldLog = st.log || [];
  st.log = [];
  setS(st);
  await save();
  // import historical log entries
  const rows = oldLog.map((l: any) => ({ t: l.t, action: l.a || "", detail: l.d || "", user_email: "استيراد" }));
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from("audit_log").insert(rows.slice(i, i + 500));
    if (error) throw error;
  }
  await loadAll();
}

/** Drop browser state on sign-out so another identity cannot inherit cached HR data. */
export function clearStore() {
  loaded = false; userEmail = ""; shadow = {}; setS(null); bump();
}
