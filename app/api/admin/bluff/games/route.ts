import { randomInt } from "crypto";
import { isAdminRequest } from "@/lib/adminRequest";
import { fromRow, type QuestionRow } from "@/lib/bluff/questions";
import { fail, loadGame, ok } from "@/lib/bluff/server";
import { buildView } from "@/lib/bluff/view";
import { supabase } from "@/lib/supabaseServer";

export const runtime = "nodejs";

const generateCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => chars[randomInt(chars.length)]).join("");
};

// Mit ?code= ein Spiel, sonst die zuletzt laufenden Spiele.
export async function GET(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const code = new URL(request.url).searchParams.get("code");

  if (code) {
    const data = await loadGame(code);
    if (!data) return fail("Spiel nicht gefunden.", 404);
    return ok(buildView(data, { kind: "host" }));
  }

  const { data, error } = await supabase
    .from("bluff_games")
    .select("code, phase, updated_at")
    .order("updated_at", { ascending: false })
    .limit(10);
  if (error) return fail(error.message, 500);

  return ok((data || []).filter((game) => game.phase !== "game_finished").slice(0, 5));
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const input = await request.json().catch(() => null);
  const pool = typeof input?.poolId === "string" ? input.poolId : "";
  const count = Number(input?.count);
  if (!pool) return fail("Wähle einen Fragenpool.");
  if (!Number.isInteger(count) || count < 1 || count > 30) return fail("1 bis 30 Fragen.");

  const { data, error } = await supabase.from("bluff_questions").select("*").eq("pool_id", pool);
  if (error) return fail(error.message, 500);

  const rows = data as QuestionRow[];
  if (rows.length < count) return fail(`Der Pool hat nur ${rows.length} Fragen.`);

  // Zufaellige Auswahl ohne Wiederholung.
  const questions = Array.from({ length: count }, () =>
    fromRow(rows.splice(randomInt(rows.length), 1)[0])
  );

  for (let attempt = 0; attempt < 3; attempt++) {
    const code = generateCode();
    const { error: insertError } = await supabase
      .from("bluff_games")
      .insert({ code, questions, phase: "lobby", round: 0, settings: {}, version: 0 });

    if (!insertError) return ok({ code });
    if (insertError.code !== "23505") return fail(insertError.message, 500);
  }

  return fail("Spiel konnte nicht angelegt werden.", 500);
}
