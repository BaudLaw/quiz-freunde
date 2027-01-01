"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/higherLower/api";
import type { HlView } from "@/lib/higherLower/view";
import { supabase } from "@/lib/supabase";

// Haelt den Spielstand aktuell: sofort ueber Supabase Realtime und zur
// Sicherheit alle paar Sekunden per Nachfrage.
export function useGame(url: string, code: string) {
  const [view, setView] = useState<HlView | null>(null);
  const [error, setError] = useState("");
  // Unterschied zwischen Server- und Geraeteuhr fuer den Timer.
  const [offset, setOffset] = useState(0);
  const version = useRef(-1);

  const apply = useCallback((next: HlView) => {
    // Eine verspaetete Antwort darf keinen neueren Stand ueberschreiben.
    if (next.version < version.current) return;
    version.current = next.version;
    setOffset(next.serverNow - Date.now());
    setView(next);
  }, []);

  const refresh = useCallback(async () => {
    const result = await api<HlView>(url);
    if (result.data) apply(result.data);
    setError(result.error);
  }, [url, apply]);

  useEffect(() => {
    if (!code) return;
    version.current = -1;
    Promise.resolve().then(refresh);

    const channel = supabase
      .channel(`hl-${code}`)
      .on("broadcast", { event: "update" }, refresh)
      .subscribe();
    const poll = window.setInterval(refresh, 2500);

    return () => {
      window.clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [code, refresh]);

  return { view, error, offset, apply, refresh };
}

// Restzeit in Sekunden oder null ohne Timer.
export function useCountdown(view: HlView | null, offset: number) {
  const [now, setNow] = useState(0);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, []);

  if (!view?.timerSeconds || view.phase !== "playing") return null;
  if (!view.timerEnd) return Math.ceil((view.timerLeft || view.timerSeconds * 1000) / 1000);
  if (!now) return view.timerSeconds;
  return Math.max(0, Math.ceil((view.timerEnd - now - offset) / 1000));
}
