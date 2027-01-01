import { randomInt } from "crypto";
import { isAdminRequest } from "@/lib/adminRequest";
import {
  activePlayers,
  everyoneAnswered,
  everyoneVoted,
  MIN_PLAYERS,
  REVEAL_PHASES,
  roundAnswers,
  roundDone,
} from "@/lib/bluff/engine";
import { fail, loadGame, ok, ping } from "@/lib/bluff/server";
import type { BluffData, BluffPhase, BluffSettings } from "@/lib/bluff/types";
import { buildView } from "@/lib/bluff/view";
import { supabase } from "@/lib/supabaseServer";

export const runtime = "nodejs";

type Change = { phase?: BluffPhase; round?: number; settings?: BluffSettings };
type Input = {
  type?: string;
  answerId?: string;
  playerId?: string;
  command?: string;
  seconds?: number;
};

class Refused extends Error {}
const need = (condition: unknown, message: string) => {
  if (!condition) throw new Refused(message);
};

async function check(result: PromiseLike<{ error: { message: string; code?: string } | null }>) {
  const { error } = await result;
  // Ein Doppelklick darf an den eindeutigen Indizes haengen bleiben.
  if (error && error.code !== "23505") throw new Error(error.message);
}

// Fuehrt die Nebenwirkungen aus und liefert die Aenderung am Spiel.
async function run(data: BluffData, action: Input): Promise<Change> {
  const { game, players } = data;
  const now = Date.now();

  switch (action.type) {
    case "start":
      need(game.phase === "lobby", "Das Spiel läuft schon.");
      need(activePlayers(data).length >= MIN_PLAYERS, `Es braucht mindestens ${MIN_PLAYERS} Spieler.`);
      return { phase: "answer_input", round: 0, settings: {} };

    case "voting": {
      need(game.phase === "answer_input", "Gerade werden keine Antworten gesammelt.");
      need(everyoneAnswered(data), "Noch haben nicht alle geantwortet.");
      const active = new Set(activePlayers(data).map((p) => p.id));

      await check(
        supabase.from("bluff_answers").insert({
          game_id: game.id,
          round: game.round,
          player_id: null,
          text: game.questions[game.round].answer,
        })
      );
      const fresh = (await loadGame(game.code))!;
      const answers = roundAnswers(fresh).filter((a) => !a.player_id || active.has(a.player_id));
      // Einmal mischen und speichern, damit die Reihenfolge stabil bleibt.
      for (let i = answers.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [answers[i], answers[j]] = [answers[j], answers[i]];
      }
      for (const [position, answer] of answers.entries()) {
        await check(supabase.from("bluff_answers").update({ position }).eq("id", answer.id));
      }
      // Bluffs entfernter Spieler kommen nicht zur Abstimmung.
      for (const answer of roundAnswers(fresh)) {
        if (answer.player_id && !active.has(answer.player_id)) {
          await check(supabase.from("bluff_answers").delete().eq("id", answer.id));
        }
      }
      return { phase: "voting", settings: {} };
    }

    case "showVotes":
      need(game.phase === "voting", "Gerade wird nicht abgestimmt.");
      need(everyoneVoted(data), "Noch haben nicht alle abgestimmt.");
      return { phase: "votes_reveal", settings: {} };

    case "reveal": {
      need(REVEAL_PHASES.includes(game.phase), "Zuerst die Stimmen anzeigen.");
      const answer = roundAnswers(data).find((a) => a.id === action.answerId);
      need(answer, "Antwort nicht gefunden.");
      need(!answer!.revealed_at, "Diese Antwort ist schon aufgelöst.");
      const revealed_at = new Date(now).toISOString();
      await check(supabase.from("bluff_answers").update({ revealed_at }).eq("id", answer!.id));
      answer!.revealed_at = revealed_at;
      return { phase: roundDone(data) ? "round_complete" : "answer_reveal" };
    }

    case "next":
      need(game.phase === "round_complete", "Die Frage ist noch nicht fertig aufgelöst.");
      need(game.round + 1 < game.questions.length, "Das war die letzte Frage.");
      need(activePlayers(data).length >= MIN_PLAYERS, `Es braucht mindestens ${MIN_PLAYERS} Spieler.`);
      return { phase: "answer_input", round: game.round + 1, settings: {} };

    case "finish":
      need(game.phase !== "game_finished", "Das Spiel ist schon beendet.");
      return { phase: "game_finished", settings: {} };

    case "remove":
    case "restore": {
      const player = players.find((p) => p.id === action.playerId);
      need(player, "Spieler nicht gefunden.");
      const query = supabase.from("bluff_players");
      // In der Lobby ganz loeschen, damit der Name wieder frei ist.
      await check(
        action.type === "remove" && game.phase === "lobby"
          ? query.delete().eq("id", player!.id)
          : query.update({ removed: action.type === "remove" }).eq("id", player!.id)
      );
      return {};
    }

    case "timer": {
      const { timerEnd, timerLeft, ...rest } = game.settings;
      if (action.command === "start") {
        const seconds = Math.min(600, Math.max(5, Number(action.seconds) || 60));
        return { settings: { ...rest, timerEnd: now + (timerLeft || seconds * 1000) } };
      }
      if (action.command === "pause" && timerEnd) {
        return { settings: { ...rest, timerLeft: Math.max(0, timerEnd - now) } };
      }
      return { settings: rest };
    }

    case "media": {
      const restart = action.command === "restart";
      return {
        settings: {
          ...game.settings,
          mediaPlaying: action.command !== "pause",
          mediaRestart: (game.settings.mediaRestart ?? 0) + (restart ? 1 : 0),
        },
      };
    }

    default:
      throw new Refused("Unbekannte Aktion.");
  }
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const input = await request.json().catch(() => null);
  const code = typeof input?.code === "string" ? input.code : "";
  const action = input?.action as Input | undefined;
  if (!code || !action?.type) return fail("Pflichtfelder fehlen.");

  const data = await loadGame(code);
  if (!data) return fail("Spiel nicht gefunden.", 404);

  // Jeder Klick gehoert zu genau einem Stand. Ein Doppelklick laeuft ins Leere.
  const outdated = "Die Aktion wurde schon ausgeführt oder ist veraltet.";
  if (input.version !== data.game.version) return fail(outdated, 409);

  try {
    const change = await run(data, action);
    const { data: updated, error } = await supabase
      .from("bluff_games")
      .update({ ...change, version: data.game.version + 1, updated_at: new Date().toISOString() })
      .eq("id", data.game.id)
      .eq("version", data.game.version)
      .select("id");
    if (error) return fail(error.message, 500);
    if (!updated?.length) return fail(outdated, 409);
  } catch (error) {
    if (error instanceof Refused) return fail(error.message);
    return fail(error instanceof Error ? error.message : "Fehler", 500);
  }

  await ping(data.game.code);

  return ok(buildView((await loadGame(code))!, { kind: "host" }));
}
