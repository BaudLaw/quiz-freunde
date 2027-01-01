"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// Nach einem Wechsel innerhalb der Seite nicht erneut das Startbild zeigen.
let openedBefore = false;

const ease = "duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

export default function Home() {
  const [open, setOpen] = useState(openedBefore);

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
    <main
      className={`relative min-h-dvh bg-[#020617] text-white ${
        open ? "" : "h-dvh overflow-hidden"
      }`}
    >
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
            ? "top-6 w-32 translate-y-0"
            : "top-1/2 w-[min(70vw,60vh,28rem)] -translate-y-1/2"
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

      <div
        inert={!open}
        className={`relative z-10 mx-auto flex max-w-4xl flex-col items-center gap-8 px-6 pb-10 pt-44 transition-all delay-300 ${ease} ${
          open ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
        }`}
      >
        <div className="text-center">
          <h1 className="text-4xl font-black sm:text-5xl">Baudiful Quizzez</h1>
          <p className="mt-2 text-slate-400">Wähle deinen Spielmodus</p>
        </div>

        <div className="grid w-full gap-6 sm:grid-cols-2">
          <section className="quiz-panel quiz-glow flex flex-col gap-5 rounded-3xl border-2 border-cyan-400/60 p-6 text-center">
            <div>
              <h2 className="text-3xl font-black text-cyan-300">Jeopardy</h2>
              <p className="mt-2 text-slate-300">
                Kategorien wählen, buzzern, Punkte sammeln.
              </p>
            </div>

            <div className="mt-auto grid gap-3">
              <Link
                href="/host"
                className="quiz-button rounded-xl bg-cyan-500 px-6 py-4 font-black text-black"
              >
                Spiel hosten
              </Link>
              <Link
                href="/join"
                className="rounded-xl border border-cyan-400/60 px-6 py-4 font-bold hover:bg-cyan-400/10"
              >
                Beitreten
              </Link>
            </div>
          </section>

          <section className="quiz-panel quiz-glow flex flex-col gap-5 rounded-3xl border-2 border-cyan-400/60 p-6 text-center">
            <div>
              <h2 className="text-3xl font-black text-cyan-300">Higher or Lower</h2>
              <p className="mt-2 text-slate-300">
                Rangliste bauen, Herzen behalten, überleben.
              </p>
            </div>

            <div className="mt-auto grid gap-3">
              <Link
                href="/higher-lower/host"
                className="quiz-button rounded-xl bg-cyan-500 px-6 py-4 font-black text-black"
              >
                Spiel hosten
              </Link>
              <Link
                href="/higher-lower/sets"
                className="rounded-xl border border-cyan-400/60 px-6 py-4 font-bold hover:bg-cyan-400/10"
              >
                Sets verwalten
              </Link>
            </div>
          </section>

          <section className="quiz-panel quiz-glow flex flex-col gap-5 rounded-3xl border-2 border-cyan-400/60 p-6 text-center">
            <div>
              <h2 className="text-3xl font-black text-cyan-300">Bluff Quiz</h2>
              <p className="mt-2 text-slate-300">Erfinden, täuschen, Wahrheit erkennen.</p>
            </div>

            <div className="mt-auto grid gap-3">
              <Link href="/bluff/host" className="quiz-button rounded-xl bg-cyan-500 px-6 py-4 font-black text-black">
                Spiel hosten
              </Link>
              <Link href="/bluff/join" className="rounded-xl border border-cyan-400/60 px-6 py-4 font-bold hover:bg-cyan-400/10">
                Beitreten
              </Link>
            </div>
          </section>

          <section className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-slate-700 p-6 text-center text-slate-500">
            <h2 className="text-2xl font-black">Neuer Spielmodus</h2>
            <p>Kommt bald</p>
          </section>
        </div>

        <Link
          href="/admin"
          className="text-sm font-bold text-slate-400 underline-offset-4 hover:text-white hover:underline"
        >
          Admin-Dashboard
        </Link>
      </div>
    </main>
  );
}
