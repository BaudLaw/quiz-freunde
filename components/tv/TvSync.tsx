"use client";

import { useTvSync } from "@/lib/tv/client";
import type { TvMode } from "@/lib/tv/state";

// Als Bauteil, damit erst nach der Anmeldung gesendet wird.
export default function TvSync({ mode, code }: { mode: TvMode; code: string | null }) {
  useTvSync(mode, code);
  return null;
}
