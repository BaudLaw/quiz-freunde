"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AdminAuthGate from "@/components/AdminAuthGate";
import AdminLogoutButton from "@/components/AdminLogoutButton";
import Backdrop from "@/components/tv/Backdrop";
import ModeGrid from "@/components/tv/ModeGrid";
import Settings from "@/components/tv/Settings";
import TvSync from "@/components/tv/TvSync";
import { openTv } from "@/lib/tv/client";

// Nach einem Wechsel innerhalb der Seite nicht erneut das Startbild zeigen.
let openedBefore = false;

const ease = "duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

export default function Home() {
  const [open, setOpen] = useState(openedBefore);
  const router = useRouter();

  // "/#modi" fuehrt ohne Startbild direkt zu den Spielmodi.
  useEffect(() => {
    if (window.location.hash !== "#modi") return;
    openedBefore = true;
    Promise.resolve().then(() => setOpen(true));
  }, []);

  function reveal() {
    openedBefore = true;
    setOpen(true);
  }

  return (
    <main className="relative h-dvh overflow-hidden bg-[#020617] text-white">
      {/* Das Startbild ist reines Schwarz und blendet dann aus. */}
      <div
        aria-hidden
        className={`pointer-events-none fixed inset-0 bg-black transition-opacity ${ease} ${
          open ? "opacity-0" : "opacity-100"
        }`}
      />

      {/* Das Logo waechst beim Oeffnen in den Hintergrund. */}
      <img
        src="/logo.png"
        alt="Baudiful Quizzez"
        className={`pointer-events-none absolute left-1/2 top-1/2 z-20 h-[min(60vh,28rem)] w-auto max-w-[80vw] -translate-x-1/2 -translate-y-1/2 object-contain transition-all ${ease} ${
          open ? "scale-[2] opacity-0" : "scale-100 opacity-100"
        }`}
      />

      {!open && (
        <button
          type="button"
          onClick={reveal}
          autoFocus
          className="absolute inset-0 z-30 flex cursor-pointer items-end justify-center pb-10 outline-none"
        >
          <span className="animate-pulse text-sm font-bold uppercase tracking-[0.35em] text-white/60">
            Klicken zum Starten
          </span>
        </button>
      )}

      {/* Nach dem Logo zuerst das Passwort, dann die Spielmodi. */}
      {open && (
        <div className="tv-fade relative z-10 flex h-full flex-col">
          <Backdrop />
          <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto [&>div:only-child]:!my-auto [&>div:only-child]:w-[min(92%,520px)]">
            <AdminAuthGate>
              <TvSync mode="" code="" />
              <div className="flex shrink-0 items-center justify-end gap-2 p-3">
                <button
                  type="button"
                  onClick={openTv}
                  className="quiz-button min-h-[38px] cursor-pointer rounded-full bg-cyan-500 px-5 text-sm font-black text-black"
                >
                  Display öffnen
                </button>
                <Settings />
                <AdminLogoutButton />
              </div>
              <div className="flex min-h-0 flex-1 items-center justify-center landscape:pt-[6vh]">
                <ModeGrid onSelect={(mode) => router.push(mode.host)} />
              </div>
            </AdminAuthGate>
          </div>
          <Link href="/join" className="relative self-center pb-3 text-sm font-bold text-slate-300 underline-offset-4 hover:text-white hover:underline">
            Mitspielen? Beitreten mit Code
          </Link>
        </div>
      )}
    </main>
  );
}
