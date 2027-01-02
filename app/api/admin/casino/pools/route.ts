import { isAdminRequest } from "@/lib/adminRequest";
import { fail, ok } from "@/lib/casino/server";
import { supabase } from "@/lib/supabaseServer";

export const runtime = "nodejs";

export async function GET() {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const [pools, questions] = await Promise.all([
    supabase.from("casino_pools").select("id, name").order("name"),
    supabase.from("casino_questions").select("pool_id"),
  ]);
  const error = pools.error || questions.error;
  if (error) return fail(error.message, 500);

  return ok(
    (pools.data || []).map((pool) => ({
      ...pool,
      count: (questions.data || []).filter((q) => q.pool_id === pool.id).length,
    }))
  );
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const input = await request.json().catch(() => null);
  const name = typeof input?.name === "string" ? input.name.trim().slice(0, 60) : "";
  if (!name) return fail("Name fehlt.");

  const query = input.id
    ? supabase.from("casino_pools").update({ name }).eq("id", String(input.id))
    : supabase.from("casino_pools").insert({ name });
  const { data, error } = await query.select("id, name").maybeSingle();
  if (error) return fail(error.message, 500);
  if (!data) return fail("Pool nicht gefunden.", 404);

  return ok(data);
}

export async function DELETE(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return fail("Pool fehlt.");

  // Die Fragen des Pools werden mitgeloescht; laufende Spiele haben Kopien.
  const { error } = await supabase.from("casino_pools").delete().eq("id", id);
  if (error) return fail(error.message, 500);

  return ok(true);
}
