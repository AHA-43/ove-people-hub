/** Branded schedule PDF: OVE logo, brand colours, branch name, one row per employee. */
export type PdfCell = { text: string; kind: "shift" | "off" | "leave" | "none" };
export type PdfRow = { name: string; cells: PdfCell[]; shift?: "am" | "pm" };

const C = {
  deep: "#2B4729",
  green: "#3D5A2E",
  olive: "#7E8B63",
  oliveSoft: "#E6E9DC",
  cream: "#F4F0E8",
  ink: "#1F2A1F",
  muted: "#6B7262",
  offBg: "#EFEBE2",
  leaveBg: "#F6E7CF",
  leaveFg: "#8A5A12",
  am: "#FBF3DC",
  pm: "#DFE6D2",
};

/** Hides test records ("موظف تجريبي", "اختبار …") from anything that is exported. */
export const isTestEmployee = (name: string) => /تجريبي|اختبار|test/i.test(name || "");

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function scheduleHtml(opts: {
  title: string;
  subtitle: string;
  heads: string[];
  rows: PdfRow[];
  company: string;
  generated: string;
  legend?: boolean;
  /** English layout (left-to-right, English legend). */
  en?: boolean;
}) {
  const { title, subtitle, heads, rows, company, generated, legend = true, en = false } = opts;
  const L = en ? ["Morning shift", "Evening shift", "Off", "Leave"] : ["شفت صباحي", "شفت مسائي", "راحة", "إجازة"];
  const many = heads.length > 12;
  const cell = (c: PdfCell) => {
    const style =
      c.kind === "off"
        ? `background:${C.offBg};color:${C.muted}`
        : c.kind === "leave"
          ? `background:${C.leaveBg};color:${C.leaveFg}`
          : c.kind === "none"
            ? `color:${C.muted}`
            : `color:${C.ink}`;
    return `<td style="${style};padding:${many ? "6px 2px" : "10px 6px"};border-bottom:1px solid ${C.oliveSoft};text-align:center;font-weight:600;white-space:normal;line-height:1.35">${c.text
      .split(/ [←→] /)
      .map((t) => `<span style="white-space:nowrap">${esc(t)}</span>`)
      .join(en ? " → " : " ← ")}</td>`;
  };
  return `
<div dir="${en ? "ltr" : "rtl"}" style="width:${many ? 1700 : 1120}px;background:${C.cream};font-family:'Thmanyah Sans','IBM Plex Sans Arabic',Tahoma,sans-serif;color:${C.ink};font-size:${many ? 12 : 15}px">
  <div style="background:${C.deep};padding:22px 34px;display:flex;align-items:center;justify-content:space-between">
    <div>
      <div style="color:#fff;font-size:28px;font-weight:700">${esc(title)}</div>
      <div style="color:#D9DECB;font-size:16px;margin-top:6px">${esc(subtitle)}</div>
    </div>
    <img src="/brand/ove-logo.png" crossorigin="anonymous" style="height:64px" />
  </div>
  <div style="height:8px;background:${C.olive}"></div>
  <div style="padding:22px 26px 10px">
    <table style="width:100%;border-collapse:collapse;table-layout:fixed;background:#fff;border-radius:12px;overflow:hidden">
      <thead><tr>${heads
        .map(
          (h, i) =>
            `<th style="background:${C.green};color:#fff;padding:${many ? "8px 2px" : "12px 6px"};font-weight:700;${i === 0 ? `text-align:${en ? "left" : "right"};padding-${en ? "left" : "right"}:14px;width:${many ? 150 : 220}px` : "text-align:center"};white-space:normal">${esc(h)}</th>`,
        )
        .join("")}</tr></thead>
      <tbody>${rows
        .map(
          (r, i) =>
            `<tr style="background:${r.shift === "am" ? C.am : r.shift === "pm" ? C.pm : i % 2 ? "#FAF8F3" : "#fff"}"><td style="padding:${many ? "6px 10px" : "10px 14px"};border-bottom:1px solid ${C.oliveSoft};font-weight:700;white-space:normal;overflow-wrap:anywhere;word-break:normal;line-height:1.3;color:${C.ink}">${esc(r.name)}</td>${r.cells.map(cell).join("")}</tr>`,
        )
        .join("")}</tbody>
    </table>
  </div>
  ${legend ? `  <div style="display:flex;gap:18px;padding:6px 26px 4px;color:${C.muted};font-size:13px">
    <span><span style="display:inline-block;width:12px;height:12px;background:${C.am};border:1px solid ${C.oliveSoft};vertical-align:middle"></span> ${L[0]}</span>
    <span><span style="display:inline-block;width:12px;height:12px;background:${C.pm};vertical-align:middle"></span> ${L[1]}</span>
    <span><span style="display:inline-block;width:12px;height:12px;background:${C.offBg};border:1px solid ${C.oliveSoft};vertical-align:middle"></span> ${L[2]}</span>
    <span><span style="display:inline-block;width:12px;height:12px;background:${C.leaveBg};vertical-align:middle"></span> ${L[3]}</span>
  </div>` : ""}
  <div style="display:flex;justify-content:space-between;padding:10px 26px 20px;color:${C.muted};font-size:13px">
    <span>${esc(company)}</span><span>${esc(generated)}</span>
  </div>
</div>`;
}

/** Renders the HTML off-screen and saves it as a landscape A4 PDF (more pages if it is long). */
export async function downloadSchedulePdf(html: string, fileName: string, orientation: "landscape" | "portrait" = "landscape") {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-10000px;top:0;z-index:-1";
  host.innerHTML = html;
  document.body.appendChild(host);
  try {
    await document.fonts?.ready;
    await Promise.all(
      Array.from(host.querySelectorAll("img")).map((img) =>
        img.complete ? null : new Promise((r) => ((img.onload = r), (img.onerror = r))),
      ),
    );
    const canvas = await html2canvas(host.firstElementChild as HTMLElement, {
      scale: 2,
      backgroundColor: "#F4F0E8",
      useCORS: true,
    });
    const pdf = new jsPDF({ orientation, unit: "pt", format: "a4" });
    const pw = pdf.internal.pageSize.getWidth();
    const ph = pdf.internal.pageSize.getHeight();
    const pageCanvasH = Math.floor((canvas.width * ph) / pw);
    for (let y = 0, page = 0; y < canvas.height; y += pageCanvasH, page++) {
      const slice = document.createElement("canvas");
      slice.width = canvas.width;
      slice.height = Math.min(pageCanvasH, canvas.height - y);
      const ctx = slice.getContext("2d")!;
      ctx.fillStyle = "#F4F0E8";
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(canvas, 0, -y);
      if (page) pdf.addPage();
      pdf.setFillColor(244, 240, 232);
      pdf.rect(0, 0, pw, ph, "F");
      pdf.addImage(
        slice.toDataURL("image/jpeg", 0.92),
        "JPEG",
        0,
        0,
        pw,
        (slice.height * pw) / slice.width,
      );
    }
    pdf.save(fileName);
  } finally {
    host.remove();
  }
}

const EN_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const EN_BRANCH: Record<string, string> = { "فرع الروضة": "Rawdah Branch", "فرع السلام": "Al Salam Branch", "فرع الملك": "King Abdullah Road Branch" };
export const enBranch = (b: string) => EN_BRANCH[b] ?? b;
export const enDay = (d: Date) => EN_DAYS[d.getDay()] ?? "";
/** '14:30' → '2:30 PM' */
export function enTime(t?: string) {
  if (!t) return "";
  let h = +t.slice(0, 2);
  const m = t.slice(3, 5);
  const x = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}${m && m !== "00" ? ":" + m : ""} ${x}`;
}
/** Shift cell in English: '6 AM → 5 PM', 'Off', 'Leave'. */
export function enLabel(c: { t: string; in?: string; out?: string } | null | undefined) {
  if (!c) return "—";
  if (c.t === "off") return "Off";
  if (c.t === "leave") return "Leave";
  return `${enTime(c.in)} → ${enTime(c.out)}`;
}
/** English name from the record (title case) or the Arabic name if none was entered. */
export function enName(e: { name: string; nameEn?: string }) {
  const n = (e.nameEn || "").trim();
  return n ? n.toLowerCase().replace(/\b\w/g, (x) => x.toUpperCase()) : e.name;
}
