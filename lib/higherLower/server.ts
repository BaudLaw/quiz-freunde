import "server-only";

import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseServer";
import type { HlState } from "./types";

export type HlGameRow = {
  code: string;
  state: HlState;
  // Fruehere Staende ohne die Sets, fuer "Rueckgaengig".
  history: Omit<HlState, "sets">[];
  version: number;
};

export function fail(message: string, status = 400) {
  return NextResponse.json({ data: null, error: { message } }, { status });
}

export function ok<T>(data: T) {
  return NextResponse.json(
    { data, error: null },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function loadGame(code: string) {
  const { data, error } = await supabase
    .from("hl_games")
    .select("code, state, history, version")
    .eq("code", code.toUpperCase())
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data as HlGameRow | null;
}

// Nur ein Hinweis "es gibt Neues". Die Inhalte holt sich die Seite selbst.
export async function ping(code: string, version: number) {
  try {
    const channel = supabase.channel(`hl-${code}`);
    await channel.httpSend("update", { version }, { timeout: 1500 });
    await supabase.removeChannel(channel);
  } catch {
    // Die Seiten fragen zusaetzlich regelmaessig nach.
  }
}
