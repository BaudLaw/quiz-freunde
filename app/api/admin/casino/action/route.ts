import { randomInt } from "crypto";
import { isAdminRequest } from "@/lib/adminRequest";
import * as engine from "@/lib/casino/engine";
import { change, fail, ok } from "@/lib/casino/server";
import type { CasinoState } from "@/lib/casino/types";
import { buildView, stamp } from "@/lib/casino/view";

export const runtime = "nodejs";

type Input = { playerId?: unknown; paused?: unknown };

function run(state: CasinoState, type: string, input: Input): CasinoState {
  const id = String(input.playerId || "");
  switch (type) {
    case "start":
      return engine.startGame(state, randomInt(Math.max(1, state.players.length)));
    case "kick":
      return engine.removePlayer(state, id);
    case "betting":
      return engine.startBetting(state);
    case "hint":
      return engine.showHint(state);
    case "showdown":
      return engine.startShowdown(state);
    case "reveal":
      return engine.reveal(state);
    case "solution":
      return engine.showSolution(state);
    case "payout":
      return engine.payOut(state);
    case "next":
      return engine.nextHand(state);
    case "force":
      return engine.forceAction(state);
    case "sitout":
      return engine.sitOut(state, id);
    case "finish":
      return engine.finishGame(state);
    case "pause":
      return { ...state, paused: Boolean(input.paused), timerEnd: 0 };
    case "timer":
      return {
        ...state,
        timerEnd: state.timerEnd ? 0 : Date.now() + (state.settings.timerSeconds || 60) * 1000,
      };
    default:
      throw new engine.Refused("Unbekannte Aktion.");
  }
}

// Schritte, die auch waehrend einer Pause moeglich sind.
const WHILE_PAUSED = ["pause", "finish", "kick"];

export async function POST(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const input = await request.json().catch(() => null);
  const code = typeof input?.code === "string" ? input.code : "";
  const type = typeof input?.type === "string" ? input.type : "";
  if (!code || !type) return fail("Ungültige Anfrage.");

  const result = await change(code, (state) => {
    // Doppelklick oder veraltete Seite: der Schritt ist schon gemacht.
    if (!["pause", "timer", "finish", "kick"].includes(type) && input.stamp !== stamp(state)) {
      throw new engine.Refused("Der Stand hat sich geändert.");
    }
    if (state.paused && !WHILE_PAUSED.includes(type)) throw new engine.Refused("Das Spiel ist pausiert.");
    return run(state, type, input);
  });
  if ("failed" in result) return result.failed;

  const { game } = result;
  return ok(buildView(game.code, game.version, game.state, { kind: "host" }));
}
