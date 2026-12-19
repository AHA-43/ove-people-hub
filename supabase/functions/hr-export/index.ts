// Read-only HR data export endpoint protected by OVE_READ_TOKEN secret.
// Strictly SELECT-only; never modifies or deletes any records.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const ALLOWED_TABLES = new Set([
  "employees",
  "attendance",
  "leaves",
  "roster",
  "overrides",
  "att_months",
  "closed_months",
  "schedule_pubs",
  "aliases",
  "orphan_punches",
  "settings",
  "payroll_runs",
  "payslips",
  "emp_ratings",
  "penalties",
  "advance_requests",
  "shift_swaps",
  "candidates",
  "emp_assets",
  "emp_documents",
  "audit_log",
]);

const DEFAULT_TABLES = [
  "employees",
  "attendance",
  "leaves",
  "roster",
  "overrides",
  "att_months",
  "closed_months",
  "settings",
];

const MONTH_FILTER_TABLES = new Set(["attendance", "roster", "overrides"]);

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-ove-read-token, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
  });

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET") return json({ error: "METHOD_NOT_ALLOWED" }, 405);

  const expected = Deno.env.get("OVE_READ_TOKEN");
  if (!expected || expected.length < 16) {
    return json({ error: "SERVER_TOKEN_NOT_CONFIGURED" }, 500);
  }

  const authHeader = req.headers.get("authorization") || "";
  const bearer = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  const token = (req.headers.get("x-ove-read-token") || bearer).trim();

  if (!token || !timingSafeEqual(token, expected)) {
    return json({ error: "UNAUTHORIZED" }, 401);
  }

  const url = new URL(req.url);
  const tablesParam = url.searchParams.get("tables");
  const month = url.searchParams.get("month")?.trim() || "";
  if (month && !/^\d{4}-\d{2}$/.test(month)) {
    return json({ error: "INVALID_MONTH_FORMAT", expected: "YYYY-MM" }, 400);
  }

  const requestedTables = tablesParam
    ? tablesParam
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : DEFAULT_TABLES;

  for (const t of requestedTables) {
    if (!ALLOWED_TABLES.has(t)) {
      return json({ error: "TABLE_NOT_ALLOWED", table: t }, 400);
    }
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const data: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};
  const errors: Record<string, string> = {};

  for (const table of requestedTables) {
    const rows: unknown[] = [];
    const pageSize = 1000;
    let from = 0;
    let tableError = "";

    while (true) {
      let query = admin.from(table).select("*").range(from, from + pageSize - 1);
      if (month && MONTH_FILTER_TABLES.has(table)) {
        query = query.like("d", `${month}-%`);
      }
      const { data: chunk, error } = await query;
      if (error) {
        tableError = error.message;
        break;
      }
      if (!chunk || chunk.length === 0) break;
      rows.push(...chunk);
      if (chunk.length < pageSize) break;
      from += pageSize;
      // Safety cap to prevent runaway memory usage (50k rows per table)
      if (rows.length >= 50000) break;
    }

    if (tableError) {
      errors[table] = tableError;
    } else {
      data[table] = rows;
      counts[table] = rows.length;
    }
  }

  return json({
    ok: true,
    generated_at: new Date().toISOString(),
    month: month || null,
    counts,
    ...(Object.keys(errors).length ? { errors } : {}),
    data,
  });
});
