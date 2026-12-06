// Supabase Edge Function: create-code
// Only a signed-in admin can call this. It creates a random access code,
// stores only a hash of it, and returns the plain code ONCE to the admin.
import { createClient } from "npm:@supabase/supabase-js@2";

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

// Letters and digits without easily confused characters (no 0, O, 1, I, L).
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function generateCode(): string {
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  let raw = "";
  for (const b of bytes) raw += ALPHABET[b % ALPHABET.length];
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 10)}`;
}

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // 1. Who is calling? Use the caller's own sign-in token.
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(url, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData } = await userClient.auth.getUser();
    if (!userData?.user) return json({ error: "Please sign in again." }, 401);

    // 2. Are they an active admin?
    const admin = createClient(url, serviceKey);
    const { data: profile } = await admin
      .from("profiles")
      .select("role, active")
      .eq("id", userData.user.id)
      .single();
    if (!profile || profile.role !== "admin" || !profile.active) {
      return json({ error: "Only the administrator can create codes." }, 403);
    }

    // 3. Check the details sent by the admin page.
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const admissionNumber = String(body.admissionNumber ?? "").trim().toUpperCase();
    const className = String(body.className ?? "").trim();
    const accountType = body.accountType === "external" ? "external" : "school";
    const days = Math.floor(Number(body.days));

    if (!name || !admissionNumber) return json({ error: "Enter the name and ID." }, 400);
    if (!(days >= 1 && days <= 730)) return json({ error: "Days must be between 1 and 730." }, 400);

    // 4. Create the code and store only its hash.
    const code = generateCode();
    const codeHash = await sha256Hex(code + serviceKey);
    const expiresAt = new Date(Date.now() + days * 86400000).toISOString();
    const codeType = accountType === "external" ? "external_lifetime" : "school_activation";

    const { data: row, error: insertError } = await admin
      .from("access_codes")
      .insert({
        admission_number: admissionNumber,
        code_hash: codeHash,
        code_type: codeType,
        expires_at: expiresAt,
        created_by: userData.user.id,
      })
      .select("id")
      .single();
    if (insertError) return json({ error: "Could not save the code. Try again." }, 500);

    // 5. Record who did it (no code is stored in the log).
    await admin.from("audit_log").insert({
      actor_id: userData.user.id,
      action: "code_created",
      target_table: "access_codes",
      target_id: row.id,
      details: { admission_number: admissionNumber, name, class_name: className, code_type: codeType, days },
    });

    return json({ code, expires_at: expiresAt, admission_number: admissionNumber, name, class_name: className });
  } catch (_err) {
    return json({ error: "Something went wrong on the server." }, 500);
  }
});
