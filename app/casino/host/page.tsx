"use client";

import { useEffect, useState } from "react";
import AdminAuthGate from "@/components/AdminAuthGate";
import AdminLayout from "@/components/AdminLayout";
import HostShell from "@/components/HostShell";
import TvSync from "@/components/tv/TvSync";
import HostGame from "@/components/casino/HostGame";
import HostSetup from "@/components/casino/HostSetup";

export default function CasinoHost() {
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

  if (code === null) return <main className="min-h-dvh bg-[#080d18]" />;

  if (code) {
    return (
      <HostShell compact>
        <AdminAuthGate>
          <TvSync mode="quiz-casino" code={code} />
          <HostGame code={code} onLeave={() => open("")} />
        </AdminAuthGate>
      </HostShell>
    );
  }

  return (
    <AdminLayout title="Quiz Casino" subtitle="Neues Spiel vorbereiten.">
      <TvSync mode="quiz-casino" code="" />
      <HostSetup onStart={open} />
    </AdminLayout>
  );
}
