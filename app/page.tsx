"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AdminAuthGate from "@/components/AdminAuthGate";
import AdminLogoutButton from "@/components/AdminLogoutButton";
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

      {/* Dasselbe Logo wandert von der Mitte an seinen Platz oben. */}
      <img
        src="/logo.png"
        alt="Baudiful Quizzez"
        className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 transition-all ${ease} ${
          open
            ? "top-[1.5vh] h-[13vh] w-auto max-w-[40vw] translate-y-0 object-contain"
            : "top-1/2 h-[min(60vh,28rem)] w-auto max-w-[80vw] -translate-y-1/2 object-contain"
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
        <div className="tv-fade relative z-10 mx-auto flex h-full max-w-6xl flex-col gap-[2vh] overflow-y-auto px-4 pb-3 pt-[16vh]">
          <div className="flex min-h-0 flex-1 flex-col">
            <AdminAuthGate>
              <TvSync mode="" code="" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-[clamp(1.2rem,3vw,2rem)] font-black">Wähle deinen Spielmodus</h1>
                <div className="flex items-center gap-2">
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
              </div>
              <div className="mt-[2vh] flex min-h-0 flex-1 flex-col">
                <ModeGrid onSelect={(mode) => router.push(mode.host)} />
              </div>
            </AdminAuthGate>
          </div>
          <Link href="/join" className="self-center text-sm font-bold text-slate-400 underline-offset-4 hover:text-white hover:underline">
            Mitspielen? Beitreten mit Code
          </Link>
        </div>
      )}
    </main>
  );
}
