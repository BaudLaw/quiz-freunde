"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CasinoView } from "@/lib/casino/view";
import { supabase } from "@/lib/supabase";

type Result = { data: CasinoView | null; error: string; status: number };

// Haelt den Stand aktuell: sofort ueber Supabase Realtime und zur Sicherheit
// alle zwei Sekunden per Nachfrage. Aeltere Antworten werden verworfen.
export function useCasino(code: string, load: () => Promise<Result>) {
  const [view, setView] = useState<CasinoView | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(0);
  // Unterschied zwischen Server- und Geraeteuhr fuer den Timer.
  const [offset, setOffset] = useState(0);
  const version = useRef(-1);

  const apply = useCallback((next: CasinoView) => {
    if (next.version < version.current) return;
    version.current = next.version;
    setOffset(next.serverNow - Date.now());
    setView(next);
  }, []);

  const refresh = useCallback(async () => {
    const result = await load();
    if (result.data) apply(result.data);
    setError(result.error);
    setStatus(result.status);
  }, [load, apply]);

  useEffect(() => {
    if (!code) return;
    version.current = -1;
    Promise.resolve().then(refresh);

    const channel = supabase
      .channel(`casino-${code}`)
      .on("broadcast", { event: "update" }, refresh)
      .subscribe();
    const poll = window.setInterval(refresh, 2000);

    return () => {
      window.clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [code, refresh]);

  return { view, error, status, offset, apply, refresh };
}

// Restzeit in Sekunden oder null ohne Timer. Laeuft er ab, passiert nichts.
export function useTimer(view: CasinoView | null, offset: number) {
  const [now, setNow] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, []);

  if (!view?.timerEnd || !now) return null;
  return Math.max(0, Math.ceil((view.timerEnd - now - offset) / 1000));
}
