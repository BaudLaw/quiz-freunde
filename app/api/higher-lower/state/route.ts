import { fail, loadGame, ok } from "@/lib/higherLower/server";
import { publicView } from "@/lib/higherLower/view";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code") || "";
  if (!/^[A-Za-z0-9]{6}$/.test(code)) return fail("Code ist ungültig.");

  const game = await loadGame(code);
  if (!game) return fail("Spiel nicht gefunden.", 404);

  return ok(publicView(game.code, game.version, game.state));
}
