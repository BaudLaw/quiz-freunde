"use client";

import { useCallback, useEffect, useState } from "react";
import { useBluff, useTimer } from "@/components/bluff/useBluff";
import { useWakeLock } from "@/components/useWakeLock";
import { MAX_ANSWER_LENGTH } from "@/lib/bluff/engine";
import { BLUFF_SOUNDS } from "@/lib/bluff/sounds";
import type { BluffView } from "@/lib/bluff/view";
import { api } from "@/lib/client/api";
import { Sound } from "@/lib/sound";

const STORAGE_KEY = "baudiful_bluff_player";

type Me = { code: string; name: string; playerId: string; token: string };

const button =
  "w-full rounded-xl bg-cyan-500 px-6 py-4 text-lg font-black text-black disabled:opacity-40";
const field = "w-full rounded-xl border-2 border-slate-600 bg-slate-900 px-4 py-3 text-lg";

function readMe(): Me | null {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return value?.code && value?.playerId && value?.token ? value : null;
  } catch {
    return null;
  }
}

function store(me: Me | null) {
  try {
    if (me) localStorage.setItem(STORAGE_KEY, JSON.stringify(me));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ohne Speicher geht nur der Wiedereinstieg nicht.
  }
}

function confirmSound(src: string) {
  const sound = new Sound(src);
  sound.volume = 0.6;
  sound.play().catch(() => {});
}

export default function BluffJoin() {
  const [me, setMe] = useState<Me | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.resolve().then(() => {
      const linked = new URLSearchParams(window.location.search).get("room")?.toUpperCase() || "";
      const stored = readMe();
      if (stored && (!linked || linked === stored.code)) setMe(stored);
      else {
        setCode(linked);
        if (stored) setName(stored.name);
      }
    });
  }, []);

  async function join(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const stored = readMe();
    const { data, error } = await api<Me>("/api/bluff/join", {
      code,
      name,
      token: stored?.code === code ? stored.token : undefined,
    });
    setBusy(false);
    setMessage(error);
    if (data) {
      store(data);
      setMe(data);
    }
  }

  return (
    <main data-accent="bluff" className="bq min-h-dvh bg-slate-950 p-5 text-white">
      <div className="mx-auto grid max-w-md gap-5">
        <header className="flex items-center justify-center gap-3">
          <img src="/logo.png" alt="" className="w-16" />
          <span className="font-black uppercase tracking-widest text-cyan-300">Bluff Quiz</span>
        </header>

        {me ? (
          <Player
            me={me}
            onLeave={(reason) => {
              store(null);
              setMe(null);
              setCode(me.code);
              setName(me.name);
              setMessage(reason);
            }}
          />
        ) : (
          <form onSubmit={join} className="grid gap-3">
            <input
              aria-label="Raumcode"
              placeholder="Raumcode"
              className={`${field} uppercase`}
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
            />
            <input
              aria-label="Dein Name"
              placeholder="Dein Name"
              className={field}
              maxLength={20}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <button className={button} disabled={busy || code.length !== 6 || !name.trim()}>
              Beitreten
            </button>
          </form>
        )}
        {message && <p className="text-center text-rose-300">{message}</p>}
      </div>
    </main>
  );
}

function Player({ me, onLeave }: { me: Me; onLeave: (reason: string) => void }) {
  const load = useCallback(
    () => api<BluffView>("/api/bluff/state", me),
    [me]
  );
  const { view, status, error, offset, refresh } = useBluff(me.code, load);
  const seconds = useTimer(view, offset);
  const wakeLockFailed = useWakeLock(true);
  // Merkt sich Eingaben je Frage, damit sie beim Wechsel verschwinden.
  const [draft, setDraft] = useState({ round: -1, text: "" });
  const [choice, setChoice] = useState({ round: -1, id: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (status === 403 || status === 404) onLeave(error);
    // onLeave aendert sich bei jedem Rendern.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, error]);

  if (!view?.me) return <p className="text-center">Verbinde …</p>;

  const { phase, round, question } = view;
  const text = draft.round === round ? draft.text : "";
  const chosen = choice.round === round ? choice.id : "";

  async function send(url: string, body: object, sound: string) {
    setBusy(true);
    const { error: failed } = await api(url, { ...me, round, ...body });
    setMessage(failed);
    if (!failed) confirmSound(sound);
    await refresh();
    setBusy(false);
  }

  const waiting = (title: string, hint: string) => (
    <div className="grid gap-2 rounded-2xl border-2 border-cyan-400/40 p-8 text-center">
      <p className="text-2xl font-black">{title}</p>
      <p className="text-slate-400">{hint}</p>
    </div>
  );

  return (
    <div className="grid gap-4">
      <div className="flex justify-between font-bold">
        <span>{view.me.name}</span>
        <span className="text-amber-300">{view.me.score} Punkte</span>
      </div>
      {wakeLockFailed && (
        <p className="text-center text-sm text-amber-300">Bitte Bildschirmsperre ausschalten.</p>
      )}
      {question && (
        <>
          <p className="text-center text-sm text-slate-400">
            Frage {round + 1}/{view.total}
            {seconds !== null && ` · ${seconds} s`}
          </p>
          <h1 className="text-center text-2xl font-black">{question.text}</h1>
        </>
      )}

      {view.me.removed && waiting("Du wurdest entfernt", "Melde dich beim Host.")}
      {!view.me.removed && (
        <>
          {phase === "lobby" && waiting("Du bist dabei!", "Warte, bis der Host startet.")}

          {phase === "answer_input" &&
            (view.me.answered ? (
              waiting("Antwort abgegeben", "Warte auf die anderen.")
            ) : (
              <form
                className="grid gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  send("/api/bluff/answer", { text }, BLUFF_SOUNDS.answered);
                }}
              >
                <input
                  aria-label="Deine erfundene Antwort"
                  placeholder="Deine erfundene Antwort"
                  className={field}
                  maxLength={MAX_ANSWER_LENGTH}
                  autoComplete="off"
                  value={text}
                  onChange={(event) => setDraft({ round, text: event.target.value })}
                />
                <button className={button} disabled={busy || !text.trim()}>
                  Absenden
                </button>
              </form>
            ))}

          {phase === "voting" &&
            (view.me.voted ? (
              waiting("Stimme abgegeben", "Warte auf die anderen.")
            ) : (
              <div className="grid gap-3">
                <p className="text-center font-bold">Welche Antwort ist richtig?</p>
                {view.answers.map((answer) => (
                  <button
                    key={answer.id}
                    type="button"
                    disabled={answer.own}
                    aria-pressed={chosen === answer.id}
                    onClick={() => setChoice({ round, id: answer.id })}
                    className={`rounded-xl border-2 px-4 py-3 text-lg font-black uppercase [overflow-wrap:anywhere] ${
                      answer.own
                        ? "border-slate-800 text-slate-600"
                        : chosen === answer.id
                          ? "border-amber-300 bg-amber-300 text-slate-950"
                          : "border-slate-600 bg-slate-900"
                    }`}
                  >
                    {answer.text}
                    {answer.own && <span className="block text-xs normal-case">deine Antwort</span>}
                  </button>
                ))}
                <button
                  type="button"
                  className={button}
                  disabled={busy || !chosen}
                  onClick={() => send("/api/bluff/vote", { answerId: chosen }, BLUFF_SOUNDS.voted)}
                >
                  Bestätigen
                </button>
              </div>
            ))}

          {(phase === "votes_reveal" || phase === "answer_reveal" || phase === "round_complete") &&
            waiting("Auflösung", "Schau auf den Bildschirm!")}
          {phase === "game_finished" &&
            waiting("Spiel vorbei", `Du hast ${view.me.score} Punkte.`)}
        </>
      )}
      {message && <p className="text-center text-rose-300">{message}</p>}
    </div>
  );
}
