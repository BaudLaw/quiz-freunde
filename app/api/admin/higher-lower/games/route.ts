import { randomInt } from "crypto";
import { isAdminRequest } from "@/lib/adminRequest";
import { createGame } from "@/lib/higherLower/engine";
import { fail, loadGame, ok } from "@/lib/higherLower/server";
import { fromRow, type HlSetRow } from "@/lib/higherLower/sets";
import type { HlState } from "@/lib/higherLower/types";
import { hostView } from "@/lib/higherLower/view";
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
    const game = await loadGame(code);
    if (!game) return fail("Spiel nicht gefunden.", 404);
    return ok(hostView(game.code, game.version, game.state, game.history.length));
  }

  const { data, error } = await supabase
    .from("hl_games")
    .select("code, state, updated_at")
    .order("updated_at", { ascending: false })
    .limit(10);
  if (error) return fail(error.message, 500);

  return ok(
    (data as { code: string; state: HlState; updated_at: string }[])
      .filter((game) => game.state.phase !== "finished")
      .slice(0, 5)
      .map((game) => ({
        code: game.code,
        updatedAt: game.updated_at,
        players: game.state.players.map((player) => player.name),
      }))
  );
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) return fail("Nicht autorisiert.", 401);

  const input = await request.json().catch(() => null);
  const names: string[] = (Array.isArray(input?.names) ? input.names : [])
    .map((name: unknown) => String(name ?? "").trim().slice(0, 24))
    .filter(Boolean);
  const setIds: string[] = (Array.isArray(input?.setIds) ? input.setIds : []).filter(
    (id: unknown) => typeof id === "string"
  );
  const lives = Number(input?.lives);
  const timerSeconds = Number(input?.timerSeconds) || 0;

  if (names.length < 2 || names.length > 12) return fail("Es braucht 2 bis 12 Spieler.");
  if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) {
    return fail("Jeder Name darf nur einmal vorkommen.");
  }
  if (setIds.length < 1 || setIds.length > 20) return fail("Wähle 1 bis 20 Kategorien.");
  if (!Number.isInteger(lives) || lives < 1 || lives > 5) return fail("Leben: 1 bis 5.");
  if (timerSeconds < 0 || timerSeconds > 600) return fail("Timer ist ungültig.");

  const { data, error } = await supabase.from("hl_sets").select("*").in("id", setIds);
  if (error) return fail(error.message, 500);

  const rows = data as HlSetRow[];
  const sets = setIds.flatMap((id) => rows.filter((row) => row.id === id).map(fromRow));
  if (sets.length !== setIds.length) return fail("Ein Set wurde nicht gefunden.", 404);

  const state = createGame(names, sets, { lives, timerSeconds }, Date.now());

  for (let attempt = 0; attempt < 3; attempt++) {
    const code = generateCode();
    const { error: insertError } = await supabase
      .from("hl_games")
      .insert({ code, state, history: [], version: 0 });

    if (!insertError) return ok({ code });
    if (insertError.code !== "23505") return fail(insertError.message, 500);
  }

  return fail("Spiel konnte nicht angelegt werden.", 500);
}
