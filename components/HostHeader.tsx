"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminLogoutButton from "@/components/AdminLogoutButton";
import Settings from "@/components/tv/Settings";
import { api } from "@/lib/client/api";
import { openTv, type TvResponse } from "@/lib/tv/client";

// Ist gerade ein Fernseher-Fenster offen? null = noch unbekannt.
function useTvConnected() {
  const [connected, setConnected] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const { data } = await api<TvResponse>("/api/admin/tv");
      if (!active || !data) return;
      setConnected(Boolean(data.tvSeen) && data.now - Date.parse(data.tvSeen!) < 15000);
    }
    load();
    const interval = window.setInterval(load, 5000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  return connected;
}

// Kompakte Kopfzeile aller Host- und Verwaltungsseiten.
export default function HostHeader({ mode }: { mode?: string }) {
  const connected = useTvConnected();

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-slate-700 bg-slate-950/95 px-3 backdrop-blur">
      <div className="flex min-w-0 items-center gap-3">
        <Link href="/#modi" aria-label="Zur Modusauswahl" className="shrink-0">
          <img src="/logo.png" alt="" className="h-10" />
        </Link>
        {mode && (
          <span className="truncate border-l border-slate-700 pl-3 font-black text-cyan-300">{mode}</span>
        )}
      </div>
      <div className="flex items-center gap-2">
        {connected !== null && (
          <span data-testid="tv-status" className="hidden items-center gap-1.5 text-xs font-bold text-slate-400 sm:flex">
            <span aria-hidden className={`h-2 w-2 rounded-full ${connected ? "bg-green-500" : "bg-slate-600"}`} />
            {connected ? "Display verbunden" : "Kein Display"}
          </span>
        )}
        <button
          type="button"
          onClick={openTv}
          className="min-h-[38px] cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm font-bold hover:border-cyan-400"
        >
          Display öffnen
        </button>
        <Settings />
        <AdminLogoutButton />
      </div>
    </header>
  );
}
