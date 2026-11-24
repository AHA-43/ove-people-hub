import { createFileRoute } from "@tanstack/react-router";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const KINDS = new Set(["iqama", "passport", "contract", "health", "letter", "other"]);
const MAX_BYTES = 10 * 1024 * 1024;

const sha256 = async (s: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

const random4 = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(2)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

const pickExt = (mime: string, fileName: string) => {
  if (mime === "application/pdf") return "pdf";
  const dot = fileName.lastIndexOf(".");
  if (dot !== -1) {
    const raw = fileName
      .slice(dot + 1)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 5);
    if (raw) return raw;
  }
  return "jpg";
};

const decodeBase64 = (b64: string): Uint8Array | null => {
  try {
    const clean = b64.includes(",") ? b64.slice(b64.indexOf(",") + 1) : b64;
    const bin = atob(clean.replace(/\s+/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
};

export const Route = createFileRoute("/api/public/owner-upload")({
  server: {
    handlers: {
      OPTIONS: async () => new Response("ok", { headers: cors }),
      GET: async () => json({ error: "METHOD" }, 405),
      PUT: async () => json({ error: "METHOD" }, 405),
      PATCH: async () => json({ error: "METHOD" }, 405),
      DELETE: async () => json({ error: "METHOD" }, 405),
      POST: async ({ request }) => {
        let body: {
          token?: unknown;
          emp_id?: unknown;
          kind?: unknown;
          file_name?: unknown;
          mime?: unknown;
          base64?: unknown;
          doc_no?: unknown;
          expires_on?: unknown;
          note?: unknown;
        };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return json({ error: "BAD_REQUEST" }, 400);
        }

        const token = typeof body.token === "string" ? body.token : "";
        if (!token) return json({ error: "AUTH" }, 401);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const hash = await sha256(token);

        const { data: tok, error: tokErr } = await supabaseAdmin
          .from("upload_tokens")
          .select("owner_id,expires_at")
          .eq("hash", hash)
          .gt("expires_at", new Date().toISOString())
          .maybeSingle();
        if (tokErr || !tok) return json({ error: "AUTH" }, 401);

        const ownerId = tok.owner_id;
        const empId = typeof body.emp_id === "string" ? body.emp_id.trim() : "";
        const kind = typeof body.kind === "string" ? body.kind.trim() : "";
        const mime = typeof body.mime === "string" ? body.mime.trim().toLowerCase() : "";
        const rawFileName = typeof body.file_name === "string" ? body.file_name.trim() : "";
        const base64 = typeof body.base64 === "string" ? body.base64 : "";

        if (!empId) return json({ error: "NOT_FOUND" }, 404);
        if (!KINDS.has(kind)) return json({ error: "INVALID_KIND" }, 400);
        if (mime !== "application/pdf" && !mime.startsWith("image/")) {
          return json({ error: "INVALID_MIME" }, 400);
        }
        if (!base64) return json({ error: "BAD_REQUEST" }, 400);

        const bytes = decodeBase64(base64);
        if (!bytes || bytes.byteLength === 0) return json({ error: "BAD_REQUEST" }, 400);
        if (bytes.byteLength > MAX_BYTES) return json({ error: "TOO_LARGE" }, 413);

        const { data: emp, error: empErr } = await supabaseAdmin
          .from("employees")
          .select("id")
          .eq("owner_id", ownerId)
          .eq("id", empId)
          .maybeSingle();
        if (empErr || !emp) return json({ error: "NOT_FOUND" }, 404);

        const ext = pickExt(mime, rawFileName);
        const fileName = (rawFileName || `${kind}.${ext}`).slice(0, 200);
        const path = `${ownerId}/${empId}/${kind}-${Date.now()}-${random4()}.${ext}`;

        const { error: upErr } = await supabaseAdmin.storage.from("emp-docs").upload(path, bytes, {
          contentType: mime,
          upsert: false,
        });
        if (upErr) return json({ error: "UPLOAD_FAILED" }, 500);

        const docNo = typeof body.doc_no === "string" ? body.doc_no : "";
        const expiresOn = typeof body.expires_on === "string" ? body.expires_on : "";
        const note = typeof body.note === "string" ? body.note.slice(0, 300) : "";

        const { data: inserted, error: insErr } = await supabaseAdmin
          .from("emp_documents")
          .insert({
            owner_id: ownerId,
            emp_id: empId,
            kind,
            path,
            file_name: fileName,
            mime,
            size: bytes.byteLength,
            doc_no: docNo,
            expires_on: expiresOn,
            status: "approved",
            source: "hr",
            note,
          })
          .select("id")
          .single();

        if (insErr || !inserted) {
          await supabaseAdmin.storage.from("emp-docs").remove([path]);
          return json({ error: "SAVE_FAILED" }, 500);
        }

        return json({ ok: true, id: inserted.id }, 200);
      },
    },
  },
});