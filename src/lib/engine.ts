// @ts-nocheck
/* eslint-disable */
/*
 * Attendance / schedule engine — ported function-by-function from the reference app.js.
 * DO NOT "improve" the calculations: results must match the reference exactly.
 * State object S keeps the same shape as the reference (emps, att, roster, ov, leaves, ...).
 */
import * as XLSX from "xlsx";

export let S: any = null;
export function setS(s: any) { S = s; }
export let TODAY = "";
export function refreshToday() { TODAY = iso(new Date()); }

let logSink: (a: string, d: string) => void = () => {};
export function setLogSink(fn) { logSink = fn; }

export const BR = ["فرع الروضة", "فرع السلام", "فرع الملك"];
export const DEF_CFG = { branches: BR.slice(), cats: ["موظف فرع", "إدارة", "جزئي / مقابل شهري"], company: "مؤسسة الرباعية المتميزة لتقديم المشروبات", annual: 21, grace: 15, minRest: 8, cover: {} };
export const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
export const MN = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

/** Normalise a raw state object the same way the reference load() does (without seeding/migrations). */
export function normalizeState(s: any) {
  if (!s) s = {};
  if (!s.cfg) s.cfg = JSON.parse(JSON.stringify(DEF_CFG));
  if (!s.emps) s.emps = [];
  ["leaves", "clog", "log", "raw", "orph"].forEach(function (k) { if (!s[k]) s[k] = [] });
  ["att", "ov", "months", "alias", "roster", "closed"].forEach(function (k) { if (!s[k]) s[k] = {} });
  if (!s.pubs) s.pubs = []; if (s.cfg.minRest == null) s.cfg.minRest = 8; if (!s.cfg.cover) s.cfg.cover = {};
  if (!s.cfg.cats) { s.cfg.cats = DEF_CFG.cats.slice(); s.cfg.company = DEF_CFG.company }
  if (!s.cfg.branches) s.cfg.branches = BR.slice();
  if (s.cfg.grace == null || s.cfg.grace === "") s.cfg.grace = 15;
  if (s.cfg.annual == null) s.cfg.annual = 21;
  return s;
}

/* ---------- helpers ---------- */
export const uid = function () { return Math.random().toString(36).slice(2, 9) };
export const p2 = function (n) { return String(n).padStart(2, '0') };
export function iso(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) }
export function iso16(d) { return iso(d) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes()) }
TODAY = iso(new Date());
export function dd(s) { var a = s.split('-'); return new Date(+a[0], a[1] - 1, +a[2]) }
export function addD(s, n) { var d = dd(s); d.setDate(d.getDate() + n); return iso(d) }
export function diffDays(a, b) { return Math.round((dd(a) - dd(b)) / 864e5) }
export function mins(t) { if (!t) return 0; var a = t.split(':'); return +a[0] * 60 + (+a[1] || 0) }
export function fmtM(m) { m = Math.round(m); return Math.floor(m / 60) + 'س ' + p2(m % 60) + 'د' }
export function emp(id) { return S.emps.find(function (e) { return e.id === id }) }
export function logA(a, d) { S.log.push({ t: new Date().toISOString(), a: a, d: d }); if (S.log.length > 1500) S.log.shift(); logSink(a, d) }
export function norm(s) { return String(s || '').replace(/[ً-ٟـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim().toLowerCase() }
export function digits(s) { return String(s).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632 }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776 }) }
export function csv(rows) { return '\uFEFF' + rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c }).join(',') }).join('\n') }

/* ---------- shifts ---------- */
export function shiftOn(e, d, noRoster?) {
  if (!noRoster) { var rr = S.roster && S.roster[e.id + '|' + d]; if (rr && rr.t === 'shift' && rr.in && rr.out) return { in: rr.in, out: rr.out } }
  var s = null; (e.hist || []).slice().sort(function (a, b) { return a.from < b.from ? -1 : 1 }).forEach(function (h) { if (h.from <= d) s = h });
  var i, o; if (s) { i = s.in; o = s.out } else { var dw = e.dow && e.dow[dd(d).getDay()]; if (dw && dw.in && dw.out) { i = dw.in; o = dw.out } else { i = e.shiftIn; o = e.shiftOut } }
  if (!i || !o) return null; return { in: i, out: o };
}
export function shiftDur(sh) { var a = mins(sh.in), b = mins(sh.out); return b <= a ? b + 1440 - a : b - a }
export function shiftTimes(d, sh) {
  var base = dd(d); var S0 = new Date(base); S0.setHours(0, mins(sh.in), 0, 0);
  var E0 = new Date(base); E0.setHours(0, mins(sh.out), 0, 0); if (mins(sh.out) <= mins(sh.in)) E0.setDate(E0.getDate() + 1);
  return { S0: S0, E0: E0 };
}
export function curShift(e) { return shiftOn(e, TODAY) }

/* ---------- contracts ---------- */
export function cstat(e) {
  if (e.status === 'inactive') return { t: 'منتهي الخدمة', c: 't-m', d: 99999 };
  if (e.verify && !e.end) return { t: 'يحتاج تحقق', c: 't-o', d: 99997 };
  if (!e.end) return { t: e.ctype === 'غير محدد المدة' ? 'غير محدد المدة' : 'لم يُدخل', c: e.ctype === 'غير محدد المدة' ? 't-g' : 't-m', d: 99998 };
  var d = diffDays(e.end, TODAY);
  if (d < 0) return { t: 'منتهي منذ ' + (-d) + ' يوم', c: 't-r', d: d };
  if (d <= 30) return { t: 'ينتهي بعد ' + d + ' يوم', c: 't-o', d: d };
  if (d <= 60) return { t: 'ينتهي بعد ' + d + ' يوم', c: 't-y', d: d };
  return { t: 'ساري (' + d + ' يوم)', c: 't-g', d: d };
}
export function dstat(end, none?) {
  if (!end) return { t: none || 'لم تُدخل', c: 't-o', d: 99998 };
  var d = diffDays(end, TODAY);
  if (d < 0) return { t: 'منتهية منذ ' + (-d) + ' يوم', c: 't-r', d: d };
  if (d <= 30) return { t: 'تنتهي بعد ' + d + ' يوم', c: 't-o', d: d };
  if (d <= 60) return { t: 'تنتهي بعد ' + d + ' يوم', c: 't-y', d: d };
  return { t: 'سارية (' + d + ' يوم)', c: 't-g', d: d };
}
export function h2g(txt) {
  var m = String(digits(txt || '')).match(/(\d{4})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})/); if (!m) return '';
  var y = +m[1], mo = +m[2], d = +m[3]; if (y > 1500) return (y + '-' + p2(mo) + '-' + p2(d));
  try {
    var f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric' });
    var t = new Date(Date.UTC(2024, 0, 1));
    for (var i = 0; i < 5000; i++) { var p = {}; f.formatToParts(t).forEach(function (x) { p[x.type] = x.value }); if (+p.year === y && +p.month === mo && +p.day === d) return t.toISOString().slice(0, 10); t = new Date(t.getTime() + 864e5) }
  } catch (e) { }
  return '';
}
export function g2h(iso) { try { return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso + 'T12:00:00Z')) } catch (e) { return '' } }
export function needsIQ(e) { return e.status !== 'inactive' && e.cat === 'موظف فرع' && e.nat !== 'سعودي' }
export function needsHC(e) { return e.status !== 'inactive' && e.cat === 'موظف فرع' && e.nat !== 'سعودي' } // Saudis do not need a health certificate (owner, 2026-11-22)

/* ---------- attendance engine ---------- */
export function graceOf(e) { return +(e.grace !== '' && e.grace != null ? e.grace : S.cfg.grace) }
export function parsePunches(arr) { return arr.map(function (s) { return new Date(s) }).sort(function (a, b) { return a - b }) }
export function analyze(e, D, rec) {
  var sh = shiftOn(e, D), flags = [], info = [];
  var r = { e: e, d: D, sh: sh, punches: rec.p.slice().sort(), inT: null, outT: null, brOut: null, brIn: null, brMin: 0, brDoc: false, presence: 0, work: 0, late: 0, over: 0, early: 0, extra: 0, flags: flags, info: info, conf: 'عالية', man: !!rec.man, appr: rec.appr || null, needs: false } as any;
  if (!sh) { flags.push('لا توجد دوام معرّف'); r.conf = 'منخفضة'; r.needs = true; return r }
  var T = shiftTimes(D, sh), S0 = T.S0, E0 = T.E0, mid = new Date((+S0 + +E0) / 2);
  var P = parsePunches(r.punches), n = P.length, inT = null, outT = null;
  if (rec.man) { inT = rec.man.in ? new Date(rec.man.in) : null; outT = rec.man.out ? new Date(rec.man.out) : null; info.push('تعديل يدوي') }
  else if (n === 1) {
    if (P[0] < mid) { inT = P[0]; flags.push('بصمة خروج ناقصة') } else { outT = P[0]; flags.push('بصمة دخول ناقصة') }
    r.conf = 'منخفضة';
  } else if (n >= 2) {
    var first = P[0], last = P[n - 1];
    var inOk = first < mid, outOk = last >= mid;
    if (inOk) inT = first; else flags.push('بصمة دخول ناقصة');
    if (outOk) outT = last; else flags.push('بصمة خروج ناقصة');
    if (!inOk || !outOk) r.conf = 'منخفضة';
    if (inOk && outOk) {
      var mp = P.slice(1, n - 1);
      if (mp.length === 2) { var bm = Math.round((mp[1] - mp[0]) / 6e4); if (bm >= 5 && bm <= 120) { r.brOut = mp[0]; r.brIn = mp[1]; r.brMin = bm; r.brDoc = true } else { flags.push('بصمات استراحة غير منطقية'); r.conf = 'متوسطة' } }
      else if (mp.length === 1) { flags.push('بصمة استراحة واحدة فقط'); r.conf = 'متوسطة' }
      else if (mp.length >= 3) { flags.push('بصمات متعددة (أكثر من استراحة واحدة)'); r.conf = 'متوسطة' }
      else info.push('استراحة غير موثقة');
      if (Math.abs(first - S0) > 180 * 6e4 || Math.abs(last - E0) > 300 * 6e4) { if (r.conf === 'عالية') r.conf = 'متوسطة' }
    }
  }
  r.inT = inT; r.outT = outT;
  if (inT) { r.late = Math.max(0, Math.round((inT - S0) / 6e4)); r.over = Math.max(0, r.late - graceOf(e)) }
  if (r.late > 120 && !rec.man) { flags.push('وقت الدخول بعيد عن الدوام المجدول (دوام مختلف أو تغيير غير مسجل؟)'); if (r.conf === 'عالية') r.conf = 'متوسطة' }
  if (outT) { var em = Math.round((E0 - outT) / 6e4); if (em > 0) r.early = em; else r.extra = -em }
  if (inT && outT) { r.presence = Math.round((outT - inT) / 6e4); r.work = r.presence - (r.brDoc ? r.brMin : 0) }
  // Owner rule (2026-11-22): up to 20 minutes late or early is tolerated and shown as a note, not an exception.
  var tol = Math.max(graceOf(e), 20);
  if (r.late > graceOf(e) && r.late <= tol && !(r.appr && r.appr.late)) info.push('تأخير ' + r.late + ' د ضمن السماح');
  if (r.early > 0) { var ap = r.appr && r.appr.early; if (ap) info.push('خروج مبكر معتمد'); else if (r.early <= tol) info.push('خروج مبكر ' + r.early + ' د ضمن السماح'); else flags.push('خروج مبكر بدون موافقة مسجلة') }
  if (r.over > 0 && r.appr && r.appr.late) info.push('تأخير معتمد');
  r.needs = flags.length > 0;
  return r;
}
export function leaveOn(id, D) { return S.leaves.find(function (l) { return l.emp === id && l.from <= D && D <= l.to }) }
/** Latest day that has any imported fingerprint record (YYYY-MM-DD), or '' when nothing is imported. */
export function lastAttDate() { var mx = ''; Object.keys(S.att).forEach(function (k) { var d = k.slice(k.indexOf('|') + 1); if (d > mx) mx = d }); return mx }
export function monthRows(m) {
  var rows = []; if (!S.months[m]) return rows;
  // Days after the last imported fingerprint day are not known yet: never count them as absences.
  var last = lastAttDate();
  var N = new Date(+m.slice(0, 4), +m.slice(5), 0).getDate(), has = {};
  Object.keys(S.att).forEach(function (k) { if (k.indexOf('|' + m) > -1) has[S.att[k].e] = 1 });
  S.emps.forEach(function (e) {
    if (!has[e.id]) return;
    for (var d = 1; d <= N; d++) {
      var D = m + '-' + p2(d), k = e.id + '|' + D, rec = S.att[k];
      if (D > TODAY) continue;
      if (e.start && D < e.start) continue;
      if (rec) { var r = analyze(e, D, rec); r.k = k; rows.push(r); continue }
      if (!last || D > last) continue;
      // Someone who left (inactive) is not expected to punch: no made-up absence days. Their recorded days stay.
      if (e.status === 'inactive') continue;
      if (!shiftOn(e, D)) continue;
      var ov = S.ov[k], lv = leaveOn(e.id, D), st, ok = true;
      var ro = S.roster[k];
      if (ov) { st = ov.t + (ov.note ? ' – ' + ov.note : '') }
      else if (ro && ro.t === 'off') { st = 'راحة (حسب الجدول)' }
      else if (lv) { st = 'إجازة ' + lv.type }
      else if (e.restDay !== '' && dd(D).getDay() === +e.restDay) { st = 'راحة أسبوعية' }
      else { st = 'غياب (للمراجعة)'; ok = false }
      rows.push({ k: k, e: e, d: D, absent: true, status: st, needs: !ok, flags: ok ? [] : ['غياب بدون إجازة أو إذن مسجل'], info: [], conf: ok ? 'عالية' : 'منخفضة', sh: shiftOn(e, D), presence: 0, work: 0, late: 0, over: 0, early: 0, punches: [] });
    }
  });
  return rows.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : (a.e.name < b.e.name ? -1 : 1) });
}
export function hm(d) { return d ? p2(d.getHours()) + ':' + p2(d.getMinutes()) : '—' }
/** 12h display of a Date (for punches). */
export function hm12(d) { return d ? t12(hm(d)) : '—' }

/* ---------- scheduling ---------- */
export function wkStart(s) { var d = dd(s); d.setDate(d.getDate() - d.getDay()); return iso(d) }
export function schedEmps() { return S.emps.filter(function (e) { return e.status !== 'inactive' && (shiftOn(e, TODAY, true) || (e.hist && e.hist.length)) }) }
export function branchOn(e, D) {
  var r = S.roster[e.id + '|' + D]; if (r && r.br) return r.br;
  var c = null; (e.bhist || []).slice().sort(function (a, b) { return a.from < b.from ? -1 : 1 }).forEach(function (h) { if (h.from <= D) c = h });
  return c ? c.branch : e.branch;
}
export function cellOf(e, D) {
  var r = S.roster[e.id + '|' + D];
  if (r) return { t: r.t, in: r.in || '', out: r.out || '', br: r.br || '', note: r.note || '', auto: false };
  var lv = leaveOn(e.id, D); if (lv) return { t: 'leave', in: '', out: '', br: '', note: lv.type, auto: true };
  if (e.restDay !== '' && dd(D).getDay() === +e.restDay) return { t: 'off', in: '', out: '', br: '', note: 'راحة أسبوعية', auto: true };
  var sh = shiftOn(e, D, true); if (sh) return { t: 'shift', in: sh.in, out: sh.out, br: '', note: '', auto: true };
  return null;
}
export function kindOf(c) { if (!c) return 'none'; if (c.t === 'off') return 'off'; if (c.t === 'leave') return 'lv'; var a = mins(c.in); if (mins(c.out) <= a) return 'nt'; return a >= 240 && a < 720 ? 'am' : 'pm' }
export function t12(t) { if (!t) return ''; var h = +t.slice(0, 2), m = t.slice(3, 5), x = h >= 12 ? 'م' : 'ص'; h = h % 12 || 12; return h + (m && m !== '00' ? ':' + m : '') + ' ' + x }
export function rngTxt(a, b) { return t12(a) + ' ← ' + t12(b) }
export function lblTxt(c) { if (!c) return '—'; if (c.t === 'off') return 'راحة'; if (c.t === 'leave') return 'إجازة'; return t12(c.in) + ' ← ' + t12(c.out) }
export function coverOf(b, D) {
  var am = 0, pm = 0;
  schedEmps().forEach(function (e) { if (branchOn(e, D) !== b) return; var c = cellOf(e, D); if (!c || c.t !== 'shift') return; var m = mins(c.in); if (m >= 240 && m < 720) am++; else pm++ });
  return { am: am, pm: pm };
}
export function weekDays(ws) { var a = []; for (var i = 0; i < 7; i++)a.push(addD(ws, i)); return a }
export function weekConflicts(ws) {
  var out = [], days = weekDays(ws), prev = addD(ws, -1), all = [prev].concat(days);
  schedEmps().forEach(function (e) {
    var cs = all.map(function (D) { return cellOf(e, D) }), offs = 0;
    for (var i = 1; i < cs.length; i++) {
      var c = cs[i], p = cs[i - 1];
      if (c && c.t === 'off') offs++;
      if (c && c.t === 'shift' && leaveOn(e.id, all[i]) && S.roster[e.id + '|' + all[i]]) out.push(e.name + ': مجدول دوام وهو في إجازة (' + all[i] + ')');
      if (c && c.t === 'shift' && shiftDur(c) > 720) out.push(e.name + ': دوام أطول من 12 ساعة (' + all[i] + ')');
      if (c && p && c.t === 'shift' && p.t === 'shift') {
        var pe = shiftTimes(all[i - 1], p).E0, cs0 = shiftTimes(all[i], c).S0, rest = (cs0 - pe) / 36e5;
        if (rest < S.cfg.minRest) out.push(e.name + ': راحة ' + (Math.round(rest * 10) / 10) + ' ساعة فقط بين دوام ' + all[i - 1] + ' ودوام ' + all[i] + ' (الحد المعرّف ' + S.cfg.minRest + ')');
      }
    }
    if (e.nat === 'سعودي' && offs === 0 && !cs.slice(1).some(function (c) { return c && c.t === 'leave' })) out.push(e.name + ': لا يوجد يوم راحة هذا الأسبوع (سعودي)');
  });
  S.cfg.branches.forEach(function (b) {
    var cv = S.cfg.cover[b] || {};
    days.forEach(function (D) {
      var c = coverOf(b, D);
      if (cv.am > 0 && c.am < cv.am) out.push(b + ' – ' + D + ': نقص تغطية صباحية (' + c.am + ' من ' + cv.am + ')');
      if (cv.pm > 0 && c.pm < cv.pm) out.push(b + ' – ' + D + ': نقص تغطية مسائية (' + c.pm + ' من ' + cv.pm + ')');
    });
  });
  return out;
}
export function snapWeek(ws) {
  var o = {}; schedEmps().forEach(function (e) { o[e.id] = weekDays(ws).map(function (D) { var c = cellOf(e, D); return c ? [c.t, c.in, c.out, branchOn(e, D), c.note || ''] : null }) }); return o;
}
export function lastPub(ws) { var l = S.pubs.filter(function (p) { return p.week === ws }); return l.length ? l[l.length - 1] : null }
export function copyWeek(src, dst) {
  schedEmps().forEach(function (e) {
    for (var i = 0; i < 7; i++) {
      var a = e.id + '|' + addD(src, i), b = e.id + '|' + addD(dst, i);
      if (S.roster[a]) S.roster[b] = Object.assign({}, S.roster[a], { at: new Date().toISOString(), by: 'نسخ' }); else delete S.roster[b];
    }
  });
}
/** Changes since last published snapshot (detect later edits). */
export function pubDiff(ws) {
  var l = lastPub(ws); if (!l) return null; var cur = snapWeek(ws), n = 0;
  Object.keys(cur).forEach(function (id) { if (JSON.stringify(cur[id]) !== JSON.stringify(l.snap[id] || null)) n++ });
  return n;
}
/**
 * Rotating-rest generator (spec §6). For each month in range, the k-th occurrence of `weekday`
 * gets order[k] as 'off' with note "راحة دورية (الأسبوع n)". Occurrences beyond order.length
 * (e.g. a 5th Saturday) get nobody — confirmed by the owner.
 */
export function genRotation(order, weekday, fromMonth, toMonth) {
  var n = 0, y = +fromMonth.slice(0, 4), m = +fromMonth.slice(5) - 1;
  var ey = +toMonth.slice(0, 4), em = +toMonth.slice(5) - 1;
  while (y < ey || (y === ey && m <= em)) {
    var k = 0;
    for (var d = 1; d <= 31; d++) {
      var dt = new Date(y, m, d); if (dt.getMonth() !== m) break; if (dt.getDay() !== weekday) continue;
      if (k < order.length) { var e = emp(order[k]); if (e) { S.roster[e.id + '|' + y + '-' + p2(m + 1) + '-' + p2(d)] = { t: 'off', note: 'راحة دورية (الأسبوع ' + (k + 1) + ')' }; n++ } }
      k++;
    }
    m++; if (m > 11) { m = 0; y++ }
  }
  return n;
}

/* ---------- leave ---------- */
export function leaveUsed(id, y) { return S.leaves.filter(function (l) { return l.emp === id && l.type === 'سنوية' && l.from.slice(0, 4) === String(y) }).reduce(function (a, l) { return a + l.days }, 0) }

/* ---------- import: sheet parsing ---------- */
export function readSheet(file): Promise<any[][]> {
  return new Promise(function (res, rej) {
    var r = new FileReader();
    r.onload = function () {
      try { var bytes = new Uint8Array(r.result as ArrayBuffer); var isCsv = /\.csv$/i.test(file.name); var wb = isCsv ? XLSX.read(new TextDecoder('utf-8').decode(bytes), { type: 'string', cellDates: true }) : XLSX.read(bytes, { type: 'array', cellDates: true }); var ws = wb.Sheets[wb.SheetNames[0]]; res(XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' })) }
      catch (e) { rej(e) }
    };
    r.onerror = function () { rej(new Error('Unable to read attendance file')); };
    r.readAsArrayBuffer(file);
  });
}
export function punchesIn(cell) {
  if (cell == null || cell === '') return [];
  if (cell instanceof Date) return [[cell.getHours(), cell.getMinutes()]];
  if (typeof cell === 'number') { if (cell < 1) { var m = Math.round(cell * 1440); return [[Math.floor(m / 60) % 24, m % 60]] } return [] }
  var s = digits(String(cell)), out = [], m2, re = /(\d{1,2}):(\d{2})/g;
  while ((m2 = re.exec(s))) out.push([+m2[1], +m2[2]]);
  return out;
}
export function detect(rows) {
  for (var i = 0; i < Math.min(rows.length, 25); i++) {
    var row = rows[i].map(function (c) { return String(c == null ? '' : c) }), dc = [];
    row.forEach(function (c, j) { var m = digits(c).trim().match(/^(?:اليوم|يوم|day)?\s*(\d{1,2})$/i); if (m && +m[1] >= 1 && +m[1] <= 31) dc.push({ col: j, day: +m[1] }) });
    if (dc.length >= 5) {
      var used = {}; dc.forEach(function (x) { used[x.col] = 1 });
      var fi = function (re) { return row.findIndex(function (h, j) { return !used[j] && re.test(h) }) };
      var id = fi(/id|رقم|no\b/i), nm = fi(/name|اسم/i), dp = fi(/dep|قسم|فرع|branch/i);
      if (id < 0) id = 0; if (nm < 0) nm = id === 0 ? 1 : 0;
      return { hi: i, dayCols: dc, idCol: id, nameCol: nm, deptCol: dp, header: row };
    }
  }
  return null;
}

/* ---------- learn weekly shift templates ---------- */
function r30(x) { var v = Math.round(x / 30) * 30; v = ((v % 1440) + 1440) % 1440; return p2(Math.floor(v / 60)) + ':' + p2(v % 60) }
function med(a) { a = a.slice().sort(function (x, y) { return x - y }); var n = a.length; return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2 }
function cdiff(a, b) { var d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d) }
export function learnShifts(m) {
  var res = {}, Y = +m.slice(0, 4), M = +m.slice(5), N = new Date(Y, M, 0).getDate();
  S.raw.filter(function (r) { return r.month === m }).forEach(function (raw) {
    var det = detect(raw.rows); if (!det) return;
    for (var i = det.hi + 1; i < raw.rows.length; i++) {
      var r = raw.rows[i], id = String(r[det.idCol] || '').trim(), nm = String(r[det.nameCol] || '').trim();
      var mt = matchEmp(id, nm, raw.dev || ''); if (!mt) continue; var e = mt.e, sh = shiftOn(e, m + '-01', true); if (!sh) continue;
      var night = mins(sh.out) <= mins(sh.in), cells = {};
      det.dayCols.forEach(function (dc) { if (dc.day > N) return; var v = punchesIn(r[dc.col]).map(function (t) { return t[0] * 60 + t[1] }).sort(function (a, b) { return a - b }), u = []; v.forEach(function (x) { if (!u.length || x - u[u.length - 1] > 2) u.push(x) }); cells[dc.day] = u });
      var acc = (res[e.id] = res[e.id] || { e: e, wd: {} });
      for (var d = 1; d <= N; d++) {
        var c = cells[d] || [], inn = null, out = null;
        if (night) { var ins = c.filter(function (x) { return x >= 720 }), outs = (cells[d + 1] || []).filter(function (x) { return x < 600 }); if (ins.length && outs.length) { inn = ins[0]; out = outs[outs.length - 1] } }
        else if (c.length >= 2 && c[c.length - 1] - c[0] >= 300) { inn = c[0]; out = c[c.length - 1] }
        if (inn == null) continue;
        var wd = new Date(Y, M - 1, d).getDay(); (acc.wd[wd] = acc.wd[wd] || { i: [], o: [] }); acc.wd[wd].i.push(inn); acc.wd[wd].o.push(out);
      }
    }
  });
  var outp = [];
  Object.keys(res).forEach(function (id) {
    var a = res[id], e = a.e, rows = [];
    Object.keys(a.wd).forEach(function (w) {
      var x = a.wd[w]; if (x.i.length < 2) return; if (Math.max.apply(null, x.i) - Math.min.apply(null, x.i) > 90 || Math.max.apply(null, x.o) - Math.min.apply(null, x.o) > 90) return;
      var si = r30(med(x.i)), so = r30(med(x.o)), cur = shiftOn(e, iso(new Date(Y, M - 1, 1 + ((+w - new Date(Y, M - 1, 1).getDay() + 7) % 7))), true);
      var diff = !cur || cdiff(mins(si), mins(cur.in)) >= 30 || cdiff(mins(so), mins(cur.out)) >= 30;
      if (diff) rows.push({ wd: +w, in: si, out: so, n: x.i.length, cur: cur });
    });
    if (rows.length) outp.push({ e: e, rows: rows.sort(function (p, q) { return p.wd - q.wd }) });
  });
  return outp;
}

/* ---------- import wizard ---------- */
export const HB_DEFAULT = {
  'فرع الروضة': { 'rakib': 'رقيب', 'siam': 'سيام', 'summon': 'شومون', 'saim': 'صايم', 'hesham': 'هشام', 'abduallah': 'عبدالله الرشادة' },
  'فرع السلام': { 'tufiq': 'توفيق', 'mahi': 'ماهي', 'mustafa': 'مصطفى', 'baker': 'أبو بكر', 'fahad': 'فهد', 'ali': 'علي' },
  'فرع الملك': { 'tamang': 'تامن', 'bhim': 'بيهم', 'sunar': 'سونار', 'monshi': 'مونشي', 'suhaib': 'صهيب', 'abdualah': 'الحاجي' }
};
/** Per-branch transliteration hints: settings override (cfg.hints) or the reference defaults. */
export function HB() { return (S && S.cfg && S.cfg.hints) || HB_DEFAULT }
function HINTS() { var h = {}, hb = HB(); Object.keys(hb).forEach(function (b) { Object.keys(hb[b]).forEach(function (k) { h[k] = hb[b][k] }) }); return h }
export function hintFor(nn, dev) { var hb = HB(); if (dev && hb[dev] && hb[dev][nn]) return hb[dev][nn]; if (!dev) return HINTS()[nn] || '' }
export function matchEmp(id, name, dev) {
  var a = S.alias['id:' + dev + '|' + id]; if (id && a && emp(a)) return { e: emp(a), conf: 'عالية', how: 'مطابقة محفوظة' };
  if (id) { var c = S.emps.find(function (e) { return e.code && norm(e.code) === norm(id) && (e.codeDev ? e.codeDev === dev : (!e.branch || e.branch === dev)) }); if (c) return { e: c, conf: 'عالية', how: 'رقم البصمة' } }
  var a2 = S.alias['n:' + norm(name)]; if (a2 && emp(a2)) return { e: emp(a2), conf: 'عالية', how: 'مطابقة محفوظة' };
  var nn = norm(name); if (!nn) return null;
  var ex = S.emps.filter(function (e) { return norm(e.name) === nn });
  if (ex.length === 1) return { e: ex[0], conf: 'متوسطة', how: 'الاسم' };
  var hn = hintFor(nn, dev); if (hn) { var he = S.emps.find(function (e) { return e.name === hn && (!dev || e.branch === dev) }); if (he) return { e: he, conf: 'منخفضة', how: 'تطابق صوتي مقترح – تأكد منه' } }
  var tk = nn.split(' '), best = null, bs = 0, tie = false;
  S.emps.forEach(function (e) { var t2 = norm(e.name).split(' '), i = tk.filter(function (x) { return t2.indexOf(x) > -1 }).length, sc = i / Math.min(tk.length, t2.length); if (sc > bs) { bs = sc; best = e; tie = false } else if (sc === bs && sc > 0) tie = true });
  if (best && bs >= 0.5 && !tie) return { e: best, conf: 'منخفضة', how: 'تشابه اسم' };
  return null;
}
export function wzStart(rows, fname, month) {
  var d = detect(rows);
  var W: any = { step: 2, fname: fname, rows: rows, det: d, month: month, dev: '', ent: null, res: null, done: false };
  for (var i = 0; i < Math.min(rows.length, 10); i++) { var mt = String(rows[i][0] || '').match(/(\d{4})[\/-](\d{1,2})[\/-]\d{1,2}\s*-\s*\d{4}/); if (mt) { W.month = mt[1] + '-' + p2(+mt[2]); W.monthAuto = true; break } }
  if (d) {
    // Which branch's device: employee numbers already matched to that device count most, then name hints.
    var cnt = {}, hb = HB(), devs = (S.cfg && S.cfg.branches) || Object.keys(hb);
    for (var j = d.hi + 1; j < rows.length; j++) {
      var nn = norm(rows[j][d.nameCol]), id = String(rows[j][d.idCol] == null ? '' : rows[j][d.idCol]).trim();
      devs.forEach(function (b) { if (id && S.alias && S.alias['id:' + b + '|' + id]) cnt[b] = (cnt[b] || 0) + 3 });
      Object.keys(hb).forEach(function (b) { if (hb[b][nn]) cnt[b] = (cnt[b] || 0) + 1 });
    }
    var best = '', bn = 0; Object.keys(cnt).forEach(function (b) { if (cnt[b] > bn) { bn = cnt[b]; best = b } }); W.dev = best; W.devGuess = !!best;
  }
  return W;
}
export function buildEnt(W) {
  var d = W.det, map = {}, list = [], dupRows = 0;
  for (var i = d.hi + 1; i < W.rows.length; i++) {
    var r = W.rows[i], id = String(r[d.idCol] == null ? '' : r[d.idCol]).trim(), nm = String(r[d.nameCol] == null ? '' : r[d.nameCol]).trim();
    if (!id && !nm) continue;
    var hasP = d.dayCols.some(function (dc) { return punchesIn(r[dc.col]).length });
    var key = id || norm(nm);
    if (map[key]) { map[key].rows.push(i); dupRows++; continue }
    var en: any = { key: key, id: id, name: nm, dept: d.deptCol >= 0 ? String(r[d.deptCol] || '') : '', rows: [i], hasP: hasP };
    var m = matchEmp(id, nm, W.dev); en.sel = m ? m.e.id : ''; en.conf = m ? m.conf : '—'; en.how = m ? m.how : (hasP ? 'غير مطابق' : 'لا توجد بصمات – تجاهل');
    map[key] = en; list.push(en);
  }
  W.ent = list; W.dupRows = dupRows;
}
export function assignPunches(e, P) {
  var res = {}, orph = [];
  P.forEach(function (p) {
    var d0 = iso(p), best = null, bd = 1e18;
    [addD(d0, -1), d0, addD(d0, 1)].forEach(function (D) {
      var sh = shiftOn(e, D); if (!sh) return;
      var T = shiftTimes(D, sh), lo = new Date(+T.S0 - 180 * 6e4), hi = new Date(+T.E0 + 300 * 6e4);
      if (p >= lo && p <= hi) { var mid = (+T.S0 + +T.E0) / 2, dist = Math.abs(+p - mid); if (dist < bd) { bd = dist; best = D } }
    });
    if (best) (res[best] = res[best] || []).push(iso16(p)); else orph.push(iso16(p));
  });
  return { res: res, orph: orph };
}
export function wzAnalyze(W) {
  var m = W.month, Y = +m.slice(0, 4), M = +m.slice(5), N = new Date(Y, M, 0).getDate();
  var recs = {}, orph = [], dups = 0, noShift = [], ign = [], ents = 0;
  W.ent.forEach(function (en) {
    if (!en.sel) { ign.push(en.name || en.id); return }
    var e = emp(en.sel), P = [];
    en.rows.forEach(function (ri) {
      var r = W.rows[ri]; W.det.dayCols.forEach(function (dc) {
        if (dc.day > N) return;
        punchesIn(r[dc.col]).forEach(function (t) {
          var dt = new Date(Y, M - 1, dc.day, t[0], t[1]);
          var dup = P.some(function (x) { return Math.abs(x - dt) <= 2 * 6e4 });
          if (dup) dups++; else P.push(dt);
        });
      })
    });
    P.sort(function (a, b) { return a - b });
    if (!shiftOn(e, m + '-01') && !(e.hist && e.hist.length)) { noShift.push(e.name); return }
    ents++;
    var a = assignPunches(e, P);
    Object.keys(a.res).forEach(function (D) { recs[e.id + '|' + D] = a.res[D] });
    a.orph.forEach(function (p) { orph.push({ e: e.id, p: p }) });
  });
  var exc = [], okN = 0;
  Object.keys(recs).forEach(function (k) {
    var e = emp(k.split('|')[0]), D = k.split('|')[1];
    var ex = S.att[k] ? S.att[k].p : []; var u = recs[k].concat(ex.filter(function (x) { return recs[k].indexOf(x) < 0 }));
    var r = analyze(e, D, { p: u, man: S.att[k] && S.att[k].man, appr: S.att[k] && S.att[k].appr });
    if (r.needs) exc.push(r); else okN++;
  });
  W.res = { recs: recs, orph: orph, dups: dups, noShift: noShift, ign: ign, exc: exc, ok: okN, ents: ents, days: Object.keys(recs).length };
}
/** Returns an error message, or '' on success. */
export function wzCommit(W) {
  var rs = W.res, m = W.month;
  if (S.closed[m] && !W.reproc) return 'الشهر ' + m + ' مقفل. أعد فتحه أولاً';
  if (W.reproc) { W.ent.forEach(function (en) { if (!en.sel) return; for (var d = 0; d <= 32; d++) { var D = addD(m + '-01', d - 1), k = en.sel + '|' + D; if (D.slice(0, 7) !== m && d !== 0 && d < 31) continue; if (S.att[k] && !S.att[k].man && !S.att[k].appr) delete S.att[k] } }); S.orph = S.orph.filter(function (o) { return !(o.p.slice(0, 7) === m && W.ent.some(function (en) { return en.sel === o.e })) }) }
  Object.keys(rs.recs).forEach(function (k) {
    var cur = S.att[k], u = rs.recs[k].slice();
    if (cur) cur.p.forEach(function (x) { if (u.indexOf(x) < 0) u.push(x) });
    u.sort();
    S.att[k] = { e: k.split('|')[0], d: k.split('|')[1], p: u, man: cur && cur.man, appr: cur && cur.appr };
    if (!S.att[k].man) delete S.att[k].man; if (!S.att[k].appr) delete S.att[k].appr;
  });
  W.ent.forEach(function (en) { if (en.sel) { var e = emp(en.sel); if (en.id) { S.alias['id:' + W.dev + '|' + en.id] = e.id; if (!e.code) { e.code = en.id; e.codeDev = W.dev } } else S.alias['n:' + norm(en.name)] = e.id } });
  rs.orph.forEach(function (o) { if (!S.orph.some(function (x) { return x.e === o.e && x.p === o.p })) S.orph.push(o) });
  var rid = uid(), keep = W.rows.slice(W.det.hi).map(function (r) { return r.map(function (c) { return c instanceof Date ? iso16(c) : String(c == null ? '' : c) }) });
  if (!W.reproc) S.raw.push({ id: rid, file: W.fname, month: m, dev: W.dev, at: new Date().toISOString(), rows: keep });
  S.months[m] = { at: new Date().toISOString(), file: W.fname, raw: rid };
  logA(W.reproc ? 'إعادة معالجة بصمة' : 'استيراد بصمة', W.dev + ' · ' + W.fname + ' · ' + m + ' · ' + rs.days + ' سجل يومي · ' + rs.exc.length + ' استثناء · ' + rs.ign.length + ' غير مطابق');
  W.done = true;
  return '';
}
export function reproc(raw) {
  var det = detect(raw.rows); if (!det) return false;
  var W: any = { step: 8, fname: raw.file, rows: raw.rows, det: det, month: raw.month, dev: raw.dev || '', ent: null, res: null, reproc: true };
  buildEnt(W); wzAnalyze(W); wzCommit(W); return true;
}
