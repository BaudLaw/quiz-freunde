import { isAdminRequest } from "@/lib/adminRequest";
import { prepareQuestion, fromRow, type QuestionRow } from "@/lib/casino/questions";
import { fail, ok } from "@/lib/casino/server";
import { supabase } from "@/lib/supabaseServer";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const pool = new URL(request.url).searchParams.get("pool");
  if (!pool) return fail("Pool fehlt.");

  const { data, error } = await supabase
    .from("casino_questions")
    .select("*")
    .eq("pool_id", pool)
    .order("created_at");
  if (error) return fail(error.message, 500);

  return ok((data as QuestionRow[]).map(fromRow));
}

// Eine Frage speichern ({id?, ...}) oder mehrere importieren ({questions: []}).
export async function POST(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const input = await request.json().catch(() => null);
  const pool = typeof input?.poolId === "string" ? input.poolId : "";
  if (!pool) return fail("Pool fehlt.");

  const list: unknown[] = Array.isArray(input.questions) ? input.questions : [input];
  if (!list.length || list.length > 500) return fail("1 bis 500 Fragen auf einmal.");

  const prepared = list.map(prepareQuestion);
  const wrong = prepared.findIndex((p) => p.errors.length);
  if (wrong >= 0) return fail(`Frage ${wrong + 1}: ${prepared[wrong].errors.join(" ")}`);

  const rows = prepared.map((p) => ({ ...p.row, pool_id: pool }));
  const id = !Array.isArray(input.questions) && typeof input.id === "string" ? input.id : "";
  const query = id
    ? supabase
        .from("casino_questions")
        .update({ ...rows[0], updated_at: new Date().toISOString() })
        .eq("id", id)
    : supabase.from("casino_questions").insert(rows);

  const { data, error } = await query.select("id");
  if (error) return fail(error.message, 500);
  if (!data?.length) return fail("Frage nicht gefunden.", 404);

  return ok(data.length);
}

export async function DELETE(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return fail("Frage fehlt.");

  const { error } = await supabase.from("casino_questions").delete().eq("id", id);
  if (error) return fail(error.message, 500);

  return ok(true);
}
