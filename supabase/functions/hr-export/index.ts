// Read-only HR data export endpoint protected by OVE_READ_TOKEN.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const DEFAULT_TABLES = [
  "employees",
  "attendance",
  "leaves",
  "roster",
  "overrides",
  "att_months",
  "closed_months",
  "settings",
] as const;

const EXTRA_TABLES = [
  "penalties",
  "payroll_runs",
  "payslips",
  "emp_ratings",
  "advance_requests",
  "shift_swaps",
  "candidates",
  "emp_assets",
  "emp_documents",
  "app_punches",
  "branch_geo",
  "punch_keys",
  "phone_invites",
  "schedule_pubs",
  "aliases",
  "orphan_punches",
  "audit_log",
  "raw_imports",
] as const;

const ALLOWED_TABLES = new Set<string>([...DEFAULT_TABLES, ...EXTRA_TABLES]);
const PAGE_SIZE = 1000;
const ORDER_COLUMNS: Record<string, string[]> = {
  employees: ["owner_id", "id"],
  attendance: ["owner_id", "emp_id", "d"],
  leaves: ["owner_id", "id"],
  roster: ["owner_id", "emp_id", "d"],
  overrides: ["owner_id", "emp_id", "d"],
  att_months: ["owner_id", "month"],
  closed_months: ["owner_id", "month"],
  settings: ["owner_id"],
};

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-ove-read-token, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...cors,
      ...extraHeaders,
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i]! ^ bb[i]!;
  return diff === 0;
}

function monthBounds(month: string): { start: string; end: string } {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  const nextYear = monthNumber === 12 ? year + 1 : year;
  const nextMonth = monthNumber === 12 ? 1 : monthNumber + 1;
  return {
    start: `${month}-01`,
    end: `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`,
  };
}

async function readPage(
  admin: ReturnType<typeof createClient>,
  table: string,
  month: string,
  from: number,
): Promise<unknown[]> {
  let query = admin.from(table).select("*");

  if (month) {
    const { start, end } = monthBounds(month);
    if (table === "attendance" || table === "roster" || table === "overrides") {
      query = query.gte("d", start).lt("d", end);
    } else if (table === "leaves") {
      query = query.lt("from_d", end).gte("to_d", start);
    } else if (table === "att_months" || table === "closed_months") {
      query = query.eq("month", month);
    }
  }

  for (const column of ORDER_COLUMNS[table] ?? []) {
    query = query.order(column, { ascending: true });
  }

  const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
  if (error) throw new Error("EXPORT_QUERY_FAILED");
  return data ?? [];
}

function exportBody(
  admin: ReturnType<typeof createClient>,
  tables: string[],
  month: string,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const counts: Record<string, number> = {};

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const prefix = {
          ok: true,
          generated_at: new Date().toISOString(),
          month: month || null,
        };
        controller.enqueue(encoder.encode(`${JSON.stringify(prefix).slice(0, -1)},"data":{`));

        for (const [tableIndex, table] of tables.entries()) {
          if (tableIndex > 0) controller.enqueue(encoder.encode(","));
          controller.enqueue(encoder.encode(`${JSON.stringify(table)}:[`));

          let count = 0;
          let firstRow = true;
          for (let from = 0; ; ) {
            const rows = await readPage(admin, table, month, from);
            for (const row of rows) {
              if (!firstRow) controller.enqueue(encoder.encode(","));
              controller.enqueue(encoder.encode(JSON.stringify(row)));
              firstRow = false;
            }
            count += rows.length;
            if (rows.length === 0) break;
            // Advance by rows actually received, also when a project cap is below 1000.
            from += rows.length;
          }
          counts[table] = count;
          controller.enqueue(encoder.encode("]"));
        }

        controller.enqueue(encoder.encode(`},"counts":${JSON.stringify(counts)}}`));
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "GET") return json({ error: "METHOD_NOT_ALLOWED" }, 405, { Allow: "GET" });

  const expected = Deno.env.get("OVE_READ_TOKEN");
  if (!expected || expected.length < 16) {
    return json({ error: "SERVER_TOKEN_NOT_CONFIGURED" }, 500);
  }

  const authHeader = req.headers.get("authorization") || "";
  const bearer = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  const headerToken = (req.headers.get("x-ove-read-token") || "").trim();
  const authenticated = [headerToken, bearer].some((token) =>
    token.length > 0 && timingSafeEqual(token, expected)
  );
  if (!authenticated) {
    return json({ error: "UNAUTHORIZED" }, 401, { "WWW-Authenticate": "Bearer" });
  }

  const url = new URL(req.url);
  const tablesParam = url.searchParams.get("tables");
  const month = url.searchParams.get("month")?.trim() || "";
  if (month && !/^\d{4}-(0[1-9]|12)$/.test(month)) {
    return json({ error: "INVALID_MONTH_FORMAT", expected: "YYYY-MM" }, 400);
  }

  const requestedTables = tablesParam === null
    ? [...DEFAULT_TABLES]
    : tablesParam.split(",").map((table) => table.trim()).filter(Boolean);
  if (requestedTables.length === 0 || requestedTables.some((table) => !ALLOWED_TABLES.has(table))) {
    return json({ error: "TABLE_NOT_ALLOWED" }, 400);
  }
  const tables = [...new Set(requestedTables)];

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return json({ error: "SERVER_NOT_CONFIGURED" }, 500);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return new Response(exportBody(admin, tables, month), {
    status: 200,
    headers: {
      ...cors,
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
