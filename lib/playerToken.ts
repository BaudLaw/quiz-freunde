import "server-only";

import { createHmac, timingSafeEqual } from "crypto";

// Signierter Nachweis, dass ein Geraet zu einem Spieler gehoert. Wird nicht in
// der Datenbank gespeichert, sondern aus dem Server-Schluessel berechnet.
export function createPlayerToken(playerId: string) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!secret) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY fehlt.");
  }

  return createHmac("sha256", secret).update(`player:${playerId}`).digest("hex");
}

export function isValidPlayerToken(playerId: string, token: unknown) {
  if (typeof token !== "string" || !token) {
    return false;
  }

  const input = Buffer.from(token);
  const expected = Buffer.from(createPlayerToken(playerId));

  return input.length === expected.length && timingSafeEqual(input, expected);
}
