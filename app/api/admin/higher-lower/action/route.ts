import { isAdminRequest } from "@/lib/adminRequest";
import { applyAction, type HlAction } from "@/lib/higherLower/engine";
import { fail, loadGame, ok, ping } from "@/lib/higherLower/server";
import type { HlState } from "@/lib/higherLower/types";
import { hostView } from "@/lib/higherLower/view";
import { supabase } from "@/lib/supabaseServer";

export const runtime = "nodejs";

const UNDO_STEPS = 60;

export async function POST(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const input = await request.json().catch(() => null);
  const code = typeof input?.code === "string" ? input.code : "";
  const action = input?.action as HlAction | { type: "undo" } | undefined;
  if (!code || !action?.type) return fail("Pflichtfelder fehlen.");

  const game = await loadGame(code);
  if (!game) return fail("Spiel nicht gefunden.", 404);

  // Jeder Klick gehoert zu genau einem Stand. Ein Doppelklick laeuft ins Leere.
  const outdated = "Der Zug wurde schon ausgeführt oder ist veraltet.";
  if (input.version !== game.version) return fail(outdated, 409);

  let state: HlState;
  let history = game.history;

  try {
    if (action.type === "undo") {
      const previous = history.at(-1);
      if (!previous) return fail("Es gibt nichts rückgängig zu machen.");

      history = history.slice(0, -1);
      const timer = previous.settings.timerSeconds;
      state = {
        ...previous,
        sets: game.state.sets,
        // Neue Nummer ohne Ton, damit nichts doppelt abgespielt wird.
        event: { seq: game.state.event.seq + 1, type: "none" },
        timerEnd: timer && previous.phase === "playing" ? Date.now() + timer * 1000 : 0,
        timerLeft: 0,
      };
    } else {
      state = applyAction(game.state, action, Date.now());
      if (action.type !== "timer") {
        const { sets, ...rest } = game.state;
        void sets;
        history = [...history, rest].slice(-UNDO_STEPS);
      }
    }
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Zug nicht möglich.");
  }

  const version = game.version + 1;
  const { data, error } = await supabase
    .from("hl_games")
    .update({ state, history, version, updated_at: new Date().toISOString() })
    .eq("code", game.code)
    .eq("version", game.version)
    .select("code");

  if (error) return fail(error.message, 500);
  if (!data?.length) return fail(outdated, 409);

  await ping(game.code, version);

  return ok(hostView(game.code, version, state, history.length));
}
