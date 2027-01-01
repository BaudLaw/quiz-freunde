import { roundAnswers } from "@/lib/bluff/engine";
import { authorizePlayer } from "@/lib/bluff/player";
import { fail, ok, ping } from "@/lib/bluff/server";
import { supabase } from "@/lib/supabaseServer";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = await authorizePlayer(request);
  if (auth.error) return auth.error;
  const { input, data, player } = auth;

  if (data.game.phase !== "voting") return fail("Die Abstimmung ist geschlossen.", 409);

  const answer = roundAnswers(data).find((a) => a.id === input.answerId);
  if (!answer) return fail("Antwort nicht gefunden.", 404);
  if (answer.player_id === player.id) return fail("Die eigene Antwort ist nicht wählbar.");

  // Der Primaerschluessel laesst nur eine Stimme pro Person und Frage zu.
  const { error } = await supabase.from("bluff_votes").insert({
    game_id: data.game.id,
    round: data.game.round,
    player_id: player.id,
    answer_id: answer.id,
  });
  if (error && error.code !== "23505") return fail(error.message, 500);

  await ping(data.game.code);

  return ok(true);
}
