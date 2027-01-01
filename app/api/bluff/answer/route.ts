import { MAX_ANSWER_LENGTH } from "@/lib/bluff/engine";
import { authorizePlayer } from "@/lib/bluff/player";
import { fail, ok, ping } from "@/lib/bluff/server";
import { supabase } from "@/lib/supabaseServer";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = await authorizePlayer(request);
  if (auth.error) return auth.error;
  const { input, data, player } = auth;

  const text = typeof input.text === "string" ? input.text.trim().replace(/\s+/g, " ") : "";
  if (!text) return fail("Bitte eine Antwort eingeben.");
  if (text.length > MAX_ANSWER_LENGTH) return fail(`Höchstens ${MAX_ANSWER_LENGTH} Zeichen.`);
  if (data.game.phase !== "answer_input") return fail("Die Eingabe ist geschlossen.", 409);

  const { error } = await supabase
    .from("bluff_answers")
    .insert({ game_id: data.game.id, round: data.game.round, player_id: player.id, text });
  // Schon abgegeben: die erste Antwort zaehlt.
  if (error && error.code !== "23505") return fail(error.message, 500);

  await ping(data.game.code);

  return ok(true);
}
