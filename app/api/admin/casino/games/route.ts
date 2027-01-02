import { randomInt } from "crypto";
import { isAdminRequest } from "@/lib/adminRequest";
import { createState, DEFAULT_SETTINGS } from "@/lib/casino/engine";
import { fromRow, type QuestionRow } from "@/lib/casino/questions";
import { fail, loadGame, ok } from "@/lib/casino/server";
import { buildView } from "@/lib/casino/view";
import { supabase } from "@/lib/supabaseServer";

export const runtime = "nodejs";

const generateCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => chars[randomInt(chars.length)]).join("");
};

const number = (value: unknown, fallback: number, min: number, max: number) => {
  const n = Number(value ?? fallback);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};

// Mit ?code= ein Spiel, sonst die zuletzt laufenden Spiele.
export async function GET(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const code = new URL(request.url).searchParams.get("code");

  if (code) {
    const game = await loadGame(code);
    if (!game) return fail("Spiel nicht gefunden.", 404);
    return ok(buildView(game.code, game.version, game.state, { kind: "host" }));
  }

  const { data, error } = await supabase
    .from("casino_games")
    .select("code, state, updated_at")
    .order("updated_at", { ascending: false })
    .limit(10);
  if (error) return fail(error.message, 500);

  return ok(
    (data || [])
      .filter((game) => game.state.phase !== "finished")
      .slice(0, 5)
      .map((game) => ({ code: game.code }))
  );
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const input = await request.json().catch(() => null);
  const pool = typeof input?.poolId === "string" ? input.poolId : "";
  const count = Number(input?.count);
  if (!pool) return fail("Wähle einen Fragenpool.");
  if (!Number.isInteger(count) || count < 1 || count > 50) return fail("1 bis 50 Fragen.");

  const { data, error } = await supabase.from("casino_questions").select("*").eq("pool_id", pool);
  if (error) return fail(error.message, 500);

  const rows = data as QuestionRow[];
  if (rows.length < count) return fail(`Der Pool hat nur ${rows.length} Fragen.`);

  // Zufaellige Auswahl ohne Wiederholung.
  const questions = Array.from({ length: count }, () =>
    fromRow(rows.splice(randomInt(rows.length), 1)[0])
  );

  const startChips = number(input.startChips, DEFAULT_SETTINGS.startChips, 100, 1_000_000);
  const state = createState(
    {
      startChips,
      smallBlind: number(input.smallBlind, DEFAULT_SETTINGS.smallBlind, 1, Math.floor(startChips / 4)),
      blindEvery: number(input.blindEvery, DEFAULT_SETTINGS.blindEvery, 0, 50),
      timerSeconds: number(input.timerSeconds, DEFAULT_SETTINGS.timerSeconds, 0, 300),
    },
    questions
  );

  for (let attempt = 0; attempt < 3; attempt++) {
    const code = generateCode();
    const { error: insertError } = await supabase.from("casino_games").insert({ code, state, version: 0 });

    if (!insertError) return ok({ code });
    if (insertError.code !== "23505") return fail(insertError.message, 500);
  }

  return fail("Spiel konnte nicht angelegt werden.", 500);
}
