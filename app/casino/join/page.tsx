"use client";

import { useCallback, useEffect, useState } from "react";
import { chips } from "@/components/casino/Chips";
import { useCasino, useTimer } from "@/components/casino/useCasino";
import { useWakeLock } from "@/components/useWakeLock";
import { api } from "@/lib/client/api";
import { formatNumber, parseNumber } from "@/lib/casino/numbers";
import type { ActionType } from "@/lib/casino/types";
import type { CasinoView } from "@/lib/casino/view";

const STORAGE_KEY = "baudiful_casino_player";

type Me = { code: string; name: string; playerId: string; token: string };

const button = "w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-3 text-lg font-bold disabled:opacity-40";
const primary = "w-full rounded-lg bg-cyan-500 px-3 py-3 text-lg font-black text-black disabled:opacity-40";
const field = "w-full rounded-lg border-2 border-slate-600 bg-slate-900 px-4 py-3 text-lg";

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

export default function CasinoJoin() {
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
    const { data, error } = await api<Me>("/api/casino/join", {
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
    <main data-accent="quiz-casino" className="bq matte min-h-dvh px-4 py-3 text-white">
      <div className="mx-auto grid max-w-md gap-3">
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
          <form onSubmit={join} className="grid gap-3 pt-4">
            <h1 className="f-title text-center text-4xl text-cyan-300">Quiz Casino</h1>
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
              maxLength={16}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <button className={primary} disabled={busy || code.length !== 6 || !name.trim()}>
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
  const load = useCallback(() => api<CasinoView>("/api/casino/state", me), [me]);
  const { view, status, error, offset, apply, refresh } = useCasino(me.code, load);
  const seconds = useTimer(view, offset);
  const wakeLockFailed = useWakeLock(true);
  // Eingaben gelten nur fuer die Hand oder den Zug, in dem sie gemacht wurden.
  const [guess, setGuess] = useState({ index: -1, text: "" });
  const [amount, setAmount] = useState({ key: "", value: 0 });
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (status === 403 || status === 404) onLeave(error);
    // onLeave aendert sich bei jedem Rendern.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, error]);

  if (!view?.me) return <p className="pt-10 text-center">Verbinde …</p>;

  const seat = view.players.find((p) => p.id === view.me!.id)!;
  const { phase, index, turn } = view;
  const legal = view.me.legal;
  const key = `${index}:${view.round}:${turn}`;
  const text = guess.index === index ? guess.text : "";
  const parsed = parseNumber(text);
  const target = legal && amount.key === key ? amount.value : legal?.min || 0;
  const valid = legal ? Number.isSafeInteger(target) && target >= legal.min && target <= legal.max : false;
  const actor = view.players.find((p) => p.id === view.actor);
  const asking = confirm.startsWith(`${key}|`) ? confirm.slice(key.length + 1) : "";

  async function send(body: object) {
    setBusy(true);
    setMessage("");
    const result = await api<CasinoView>("/api/casino/act", { ...me, index, turn, ...body });
    if (result.data) apply(result.data);
    else {
      setMessage(result.error);
      await refresh();
    }
    setConfirm("");
    setBusy(false);
  }

  // Chip-Aktionen und Fold erst nach einer zweiten Bestaetigung.
  const ask = (type: ActionType, label: string, style: string) => (
    <button
      type="button"
      className={asking === type ? `${primary} ring-4 ring-white/70` : style}
      disabled={busy || ((type === "bet" || type === "raise") && !valid)}
      onClick={() => {
        if (asking === type) send({ type, to: target });
        else setConfirm(`${key}|${type}`);
      }}
    >
      {asking === type ? `${label} – bestätigen` : label}
    </button>
  );

  const note = (title: string, hint?: string) => (
    <div className="rounded-lg border border-slate-700 bg-slate-900 p-4 text-center">
      <p className="text-xl font-black">{title}</p>
      {hint && <p className="text-slate-400">{hint}</p>}
    </div>
  );

  const line = (label: string, value: string) => (
    <p className="flex justify-between">
      <span className="text-slate-400">{label}</span>
      <strong className="f-num">{value}</strong>
    </p>
  );

  const raise = legal?.actions.includes("raise") ? "raise" : legal?.actions.includes("bet") ? "bet" : null;
  const result = view.payout;
  const won = result
    ? result.pots.reduce((sum, pot) => sum + (pot.shares[seat.id] || 0), 0) + (result.refunds[seat.id] || 0)
    : 0;

  return (
    <div className="grid gap-3">
      <header className="flex items-baseline justify-between border-b border-slate-700 pb-2">
        <span className="f-title text-2xl text-cyan-300">Quiz Casino</span>
        <span className="text-slate-400">
          {phase !== "lobby" && `${index + 1} / ${view.total}`}
          {seconds !== null && ` · ${seconds} s`}
        </span>
      </header>
      {line(`${view.me.name} · Guthaben`, chips(seat.chips))}
      {wakeLockFailed && <p className="text-center text-sm text-amber-300">Bitte Bildschirmsperre ausschalten.</p>}

      {phase === "lobby" && note("Du sitzt am Tisch!", "Warte, bis der Host startet.")}

      {phase !== "lobby" && phase !== "finished" && (
        <>
          <h1 className="text-center text-xl font-black leading-snug">{view.question}</h1>
          {view.hints.map((hint, i) => (
            <p key={hint} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-sm">
              <strong className="text-cyan-300">Hinweis {i + 1}:</strong> {hint}
            </p>
          ))}
          {view.answer !== null && (
            <p className="f-num text-center text-2xl text-cyan-300">
              Lösung: {formatNumber(view.answer)} {view.unit}
            </p>
          )}
        </>
      )}

      {view.paused && note("Pause")}

      {phase === "guess" && seat.inHand && !seat.folded && view.me.guess === null && (
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (parsed !== null) send({ type: "guess", guess: parsed });
          }}
        >
          <label className="grid gap-1 text-sm text-slate-400">
            Deine geheime Schätzung {view.unit && `(${view.unit})`}
            <input
              aria-label="Deine Schätzung"
              className={`${field} f-num text-3xl text-white`}
              inputMode="decimal"
              autoComplete="off"
              maxLength={24}
              value={text}
              onChange={(event) => setGuess({ index, text: event.target.value })}
            />
          </label>
          <button className={primary} disabled={busy || view.paused || parsed === null}>
            {parsed === null ? "Schätzung bestätigen" : `${formatNumber(parsed)} bestätigen`}
          </button>
          <p className="text-center text-sm text-slate-400">Nach der Bestätigung nicht mehr änderbar.</p>
        </form>
      )}

      {view.me.guess !== null && (
        <p className="flex items-center justify-between gap-3 rounded-lg border border-slate-600 bg-slate-800 px-4 py-2">
          <span className="text-sm text-slate-400">Deine geheime Schätzung</span>
          <span className="f-num text-2xl">
            {formatNumber(view.me.guess)} <span className="text-base text-slate-400">{view.unit}</span>
          </span>
        </p>
      )}

      {phase !== "lobby" && phase !== "finished" && phase !== "hand_complete" && (
        <div className="flex justify-between gap-2 text-center text-sm">
          {[
            ["Pot", view.pot],
            ["Dein Einsatz", seat.committed],
            ["Zum Mitgehen", legal?.toCall || 0],
          ].map(([label, value]) => (
            <p key={label} className="flex-1">
              <span className="block text-slate-400">{label}</span>
              <strong className="f-num text-lg">{chips(Number(value))}</strong>
            </p>
          ))}
        </div>
      )}

      {phase === "betting" && legal && (
        <div className="grid gap-2">
          <p className="text-center font-black uppercase tracking-widest text-cyan-300">Du bist am Zug</p>
          <div className="grid grid-cols-2 gap-2">
            {legal.actions.includes("fold") && ask("fold", "Fold", button)}
            {legal.actions.includes("check") && (
              <button type="button" className={`${primary} col-span-2`} disabled={busy} onClick={() => send({ type: "check" })}>
                Check
              </button>
            )}
            {legal.actions.includes("call") && ask("call", `Call · ${chips(legal.toCall)}`, primary)}
          </div>
          {raise && (
            <div className="grid gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-400">{raise === "bet" ? "Setzen" : "Erhöhen auf"}</span>
                <input
                  aria-label="Betrag"
                  type="number"
                  inputMode="numeric"
                  className={`${field} f-num !py-2`}
                  min={legal.min}
                  max={legal.max}
                  value={target || ""}
                  onChange={(event) => setAmount({ key, value: Number(event.target.value) })}
                />
              </div>
              <input
                aria-label="Betrag wählen"
                type="range"
                className="w-full"
                min={legal.min}
                max={legal.max}
                value={Math.min(legal.max, Math.max(legal.min, target))}
                onChange={(event) => setAmount({ key, value: Number(event.target.value) })}
              />
              <p className="text-center text-xs text-slate-400">
                {chips(legal.min)} bis {chips(legal.max)} · du zahlst jetzt {chips(Math.max(0, target - seat.bet))}
              </p>
            </div>
          )}
          <div className="flex gap-2">
            {raise && ask(raise, `${raise === "bet" ? "Bet" : "Raise"} ${chips(target)}`, button)}
            {legal.actions.includes("allin") && ask("allin", `All-in · ${chips(seat.chips)}`, `${button} border-rose-400`)}
          </div>
        </div>
      )}

      {phase === "betting" && !legal && !view.paused &&
        (seat.folded || !seat.inHand
          ? note(seat.out ? "Du bist ausgeschieden" : "Du schaust zu", actor && `${actor.name} ist am Zug`)
          : note(
              seat.chips === 0 ? "Du bist All-in" : actor ? `${actor.name} ist am Zug` : "Setzrunde abgeschlossen",
              actor ? undefined : "Warte auf den Host."
            ))}
      {phase === "guess" && view.me.guess !== null && note("Schätzung gespeichert", "Warte auf die anderen.")}
      {phase === "guess" && (!seat.inHand || seat.folded) && note("Du schaust zu")}
      {(phase === "hint" || phase === "showdown") && note(phase === "hint" ? "Neuer Hinweis" : "Showdown", "Schau auf den Bildschirm.")}
      {result && note(won > 0 ? `Du bekommst ${chips(won)} Chips` : "Diesmal nichts für dich", seat.out ? "Du bist ausgeschieden." : undefined)}
      {phase === "finished" &&
        note(
          `Platz ${view.ranking.find((r) => r.id === seat.id)?.place}`,
          `Dein Endstand: ${chips(seat.chips)} Chips`
        )}

      {message && <p className="text-center text-rose-300">{message}</p>}
    </div>
  );
}
