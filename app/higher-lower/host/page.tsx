"use client";

import { useEffect, useState } from "react";
import AdminAuthGate from "@/components/AdminAuthGate";
import AdminLayout from "@/components/AdminLayout";
import HostHeader from "@/components/HostHeader";
import TvSync from "@/components/tv/TvSync";
import Game from "@/components/higherLower/Game";
import Setup from "@/components/higherLower/Setup";

export default function HigherLowerHost() {
  // Der Code steht in der Adresse, damit Neuladen im Spiel bleibt.
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    Promise.resolve().then(() =>
      setCode(new URLSearchParams(window.location.search).get("game") || "")
    );
  }, []);

  function open(next: string) {
    window.history.replaceState(null, "", next ? `?game=${next}` : window.location.pathname);
    setCode(next);
  }

  if (code === null) return <main className="min-h-dvh bg-[#020617]" />;

  if (code) {
    return (
      <main className="min-h-dvh bg-[#020617] text-white">
        <AdminAuthGate>
          <TvSync mode="higher-lower" code={code} />
          <div className="p-3 pb-0">
            <HostHeader sub={false} />
          </div>
          <Game code={code} onLeave={() => open("")} />
        </AdminAuthGate>
      </main>
    );
  }

  return (
    <AdminLayout title="Higher or Lower" subtitle="Neues Spiel vorbereiten.">
      <TvSync mode="higher-lower" code="" />
      <Setup onStart={open} />
    </AdminLayout>
  );
}
