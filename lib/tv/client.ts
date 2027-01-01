"use client";

import { useEffect } from "react";
import { api } from "@/lib/client/api";
import type { TvMode, TvState } from "./state";

export type TvResponse = { state: TvState; tvSeen: string | null; now: number };

// Nacheinander senden, damit sich zwei Aenderungen nicht ueberholen.
let queue: Promise<unknown> = Promise.resolve();

export function sendTv(patch: object) {
  const result = queue.then(() => api<TvResponse>("/api/admin/tv", patch));
  queue = result;
  return result;
}

export const openTv = () => {
  window.open("/tv", "baudiful-tv");
};

// Sagt dem Fernseher, was der Host gerade macht. null = noch nicht bekannt.
export function useTvSync(mode: TvMode, code: string | null) {
  useEffect(() => {
    if (code === null) return;
    sendTv({ mode, code });
  }, [mode, code]);
}
