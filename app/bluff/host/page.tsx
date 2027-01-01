"use client";

import { useEffect, useState } from "react";
import AdminAuthGate from "@/components/AdminAuthGate";
import AdminLayout from "@/components/AdminLayout";
import HostHeader from "@/components/HostHeader";
import TvSync from "@/components/tv/TvSync";
import HostGame from "@/components/bluff/HostGame";
import HostSetup from "@/components/bluff/HostSetup";

export default function BluffHost() {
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
          <TvSync mode="bluff" code={code} />
          <div className="p-3 pb-0">
            <HostHeader sub={false} />
          </div>
          <HostGame code={code} onLeave={() => open("")} />
        </AdminAuthGate>
      </main>
    );
  }

  return (
    <AdminLayout title="Bluff Quiz" subtitle="Neues Spiel vorbereiten.">
      <TvSync mode="bluff" code="" />
      <HostSetup onStart={open} />
    </AdminLayout>
  );
}
