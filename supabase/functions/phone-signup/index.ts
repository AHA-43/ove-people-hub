// Employee app: sign up / reset password with mobile number + one-time invite code from HR.
// The account uses a synthetic email derived from the phone (no SMS needed); my_employee() links it
// to the employee record only when app_metadata.phone_login is true, which only this function sets.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const digitsOf = (p: string) => {
  let x = String(p || "").replace(/\D/g, "");
  if (x.startsWith("00")) x = x.slice(2);
  else if (x.startsWith("05") && x.length === 10) x = "966" + x.slice(1);
  else if (x.startsWith("5") && x.length === 9) x = "966" + x;
  return x;
};
const sha256 = async (s: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "METHOD" }, 405);
  let body: { phone?: string; code?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "BAD_REQUEST" }, 400);
  }
  const digits = digitsOf(body.phone || "");
  const code = String(body.code || "").trim();
  const password = String(body.password || "");
  if (digits.length < 9 || !/^\d{6}$/.test(code)) return json({ error: "INVALID_CODE" }, 400);
  if (password.length < 8 || password.length > 72) return json({ error: "WEAK_PASSWORD" }, 400);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: owners } = await admin.from("hr_owners").select("user_id");
  const ownerIds = (owners || []).map((o: { user_id: string }) => o.user_id);
  if (!ownerIds.length) return json({ error: "INVALID_CODE" }, 400);
  const { data: emps } = await admin
    .from("employees")
    .select("owner_id,id,phone,status,extra")
    .in("owner_id", ownerIds);
  // An employee can have extra numbers (extra.altPhones, comma separated) besides the main one.
  const phonesOf = (e: { phone: string; extra?: { altPhones?: unknown } | null }) => {
    const alt = e.extra?.altPhones;
    const list = Array.isArray(alt) ? alt.map(String) : String(alt ?? "").split(/[,،;\s]+/);
    return [e.phone, ...list].filter((x) => x && String(x).trim()).map(digitsOf);
  };
  const emp = (emps || []).find(
    (e: { phone: string; status: string; extra?: { altPhones?: unknown } | null }) => e.status !== "inactive" && phonesOf(e).includes(digits),
  ) as { owner_id: string; id: string } | undefined;
  if (!emp) return json({ error: "INVALID_CODE" }, 400);

  const { data: inv } = await admin
    .from("phone_invites")
    .select("code_hash,expires_at,used_at,fails")
    .eq("owner_id", emp.owner_id)
    .eq("emp_id", emp.id)
    .maybeSingle();
  if (!inv || inv.used_at || inv.fails >= 5 || new Date(inv.expires_at) < new Date())
    return json({ error: "INVALID_CODE" }, 400);
  if ((await sha256(`${emp.id}:${code}`)) !== inv.code_hash) {
    await admin.from("phone_invites").update({ fails: inv.fails + 1 }).eq("owner_id", emp.owner_id).eq("emp_id", emp.id);
    return json({ error: "INVALID_CODE" }, 400);
  }

  const email = `${digits}@phone.ove-hr.app`;
  const meta = { app_metadata: { phone_login: true }, email_confirm: true, password };
  const created = await admin.auth.admin.createUser({ email, ...meta });
  if (created.error) {
    const why = `${(created.error as { code?: string }).code || ""} ${created.error.message || ""}`.toLowerCase();
    // Rejected by the password policy (too weak / found in leaked-password lists): tell the employee, don't treat it as "account exists".
    if (/weak|pwned|leaked|password/.test(why) && !/exist|registered|duplicate/.test(why)) {
      console.error("phone-signup: weak password rejected", why);
      return json({ error: "WEAK_PASSWORD" }, 400);
    }
    if (!/exist|registered|duplicate/.test(why)) {
      console.error("phone-signup: createUser failed", why);
      return json({ error: "SIGNUP_FAILED", reason: why.trim().slice(0, 80) }, 500);
    }
    // Existing account (code used as "forgot password"): find it and set the new password.
    let userId = "";
    for (let page = 1; page <= 20 && !userId; page++) {
      const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      const u = data?.users?.find((x: { email?: string }) => (x.email || "").toLowerCase() === email);
      if (u) userId = u.id;
      if (!data?.users?.length) break;
    }
    if (!userId) return json({ error: "SIGNUP_FAILED", reason: "user_not_found_after_exists" }, 500);
    const upd = await admin.auth.admin.updateUserById(userId, meta);
    if (upd.error) {
      const w = `${(upd.error as { code?: string }).code || ""} ${upd.error.message || ""}`.toLowerCase();
      console.error("phone-signup: update failed", w);
      return json({ error: /weak|pwned|leaked|password/.test(w) ? "WEAK_PASSWORD" : "SIGNUP_FAILED", reason: w.trim().slice(0, 80) }, /weak|pwned|leaked|password/.test(w) ? 400 : 500);
    }
  }
  await admin
    .from("phone_invites")
    .update({ used_at: new Date().toISOString() })
    .eq("owner_id", emp.owner_id)
    .eq("emp_id", emp.id);
  return json({ email });
});
