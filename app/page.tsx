"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AdminAuthGate from "@/components/AdminAuthGate";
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
    <main className="relative h-dvh overflow-hidden bg-[#0b0c0e] text-white">
      {/* Das Startbild ist reines Schwarz und blendet dann aus. */}
      <div
        aria-hidden
        className={`pointer-events-none fixed inset-0 bg-black transition-opacity ${ease} ${
          open ? "opacity-0" : "opacity-100"
        }`}
      />

      {/* Das Logo wandert von der Mitte in die Ecke oben links. */}
      <img
        src="/logo.png"
        alt="Baudiful Quizzez"
        className={`pointer-events-none absolute z-20 w-auto object-contain transition-all ${ease} ${
          open
            ? "left-[2vw] top-[1.5vh] h-[11vh] max-w-[30vw] translate-x-0 translate-y-0"
            : "left-1/2 top-1/2 h-[min(60vh,28rem)] max-w-[80vw] -translate-x-1/2 -translate-y-1/2"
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
              <div className="flex h-[14vh] shrink-0 items-center justify-end gap-3 px-[2vw]">
                <button
                  type="button"
                  onClick={openTv}
                  className="min-h-[38px] cursor-pointer rounded-[7px] border border-[#45474a] bg-[#25272a] px-5 text-sm font-semibold text-[#eae7e0] hover:bg-[#33363a]"
                >
                  Display öffnen
                </button>
                <Settings square />
              </div>
              <div className="flex min-h-0 flex-1 items-center justify-center">
                <ModeGrid onSelect={(mode) => router.push(mode.host)} />
              </div>
            </AdminAuthGate>
          </div>
          <Link href="/join" className="relative self-center pb-3 text-sm font-medium text-[#929292] underline-offset-4 hover:text-[#eae7e0] hover:underline">
            Mitspielen? Beitreten mit Code
          </Link>
        </div>
      )}
    </main>
  );
}
