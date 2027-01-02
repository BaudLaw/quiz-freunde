"use client";

import { useCallback, useContext, useEffect, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { chips, ChipStacks } from "@/components/casino/Chips";
import { useCasino, useTimer } from "@/components/casino/useCasino";
import { TvVolumes } from "@/components/tv/volume";
import { useWakeLock } from "@/components/useWakeLock";
import { api } from "@/lib/client/api";
import { formatNumber } from "@/lib/casino/numbers";
import { CASINO_SOUNDS, EVENT_SOUNDS } from "@/lib/casino/sounds";
import type { CasinoView, SeatView } from "@/lib/casino/view";
import { preloadSound, Sound } from "@/lib/sound";

// Die Anzeige ist auf 1920x1080 gezeichnet und wird als Ganzes skaliert.
const WIDTH = 1920;
const HEIGHT = 1080;
const CENTER = { x: 960, y: 690 };

// Sitze im Uhrzeigersinn, beginnend unten in der Mitte.
const SLOTS = [
  [960, 915],
  [560, 915],
  [230, 760],
  [230, 450],
  [560, 260],
  [960, 260],
  [1360, 260],
  [1690, 450],
  [1690, 760],
  [1360, 915],
];
const LAYOUTS: Record<number, number[]> = {
  1: [0],
  2: [0, 5],
  3: [0, 3, 7],
  4: [0, 3, 5, 7],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 7, 8],
  7: [0, 2, 3, 4, 6, 7, 8],
  8: [0, 1, 3, 4, 5, 6, 7, 9],
  9: [0, 1, 2, 3, 4, 6, 7, 8, 9],
  10: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
};

type Flight = { key: string; from: number[]; to: number[]; amount: number };

function useStageScale() {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() =>
      setScale(Math.min(element.clientWidth / WIDTH, element.clientHeight / HEIGHT))
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return { ref, scale };
}

function Seat({ seat, view, position }: { seat: SeatView; view: CasinoView; position: number[] }) {
  const active = view.actor === seat.id;
  const won = view.phase === "hand_complete" && view.payout?.pots.some((p) => p.winners.includes(seat.id));
  const dim = seat.folded || seat.out || (view.phase !== "lobby" && !seat.inHand);
  const marker = [
    view.dealer === seat.id && "dealer",
    view.sb === seat.id && "small-blind",
    view.bb === seat.id && "big-blind",
  ].filter(Boolean) as string[];
  const status = active
    ? "Am Zug"
    : seat.out
      ? "Ausgeschieden"
      : view.phase === "guess"
        ? seat.folded
          ? seat.last
          : seat.guessed
            ? "Bereit"
            : "Schätzt …"
        : won
          ? "Gewinnt"
          : seat.last;

  return (
    <div
      data-testid={`seat-${seat.name}`}
      className="casino-seat absolute"
      data-active={active || won || undefined}
      data-dim={dim || undefined}
      style={{ left: position[0] - 170, top: position[1] - 75, width: 340, height: 150 }}
    >
      <div className="absolute left-5 top-2">
        <p className="max-w-44 truncate text-[27px] font-bold leading-tight">{seat.name}</p>
        <p className="f-num text-[34px] leading-tight text-cyan-300">{chips(seat.chips)}</p>
        <p className="text-[19px] text-slate-400">{seat.committed ? `Einsatz ${chips(seat.committed)}` : " "}</p>
        <p className={`text-[17px] font-bold uppercase tracking-wider ${active || won ? "text-cyan-300" : "text-slate-400"}`}>
          {status}
        </p>
      </div>

      {seat.inHand && !seat.folded && seat.guessed && (
        <div className="casino-card absolute right-4 top-3" data-open={seat.guess !== null || undefined}>
          {seat.guess === null ? (
            <img src="/casino/card-back.svg" alt="verdeckte Schätzung" className="h-full" />
          ) : (
            <div className="casino-card-front">
              <span className={seat.guess.length > 8 ? "text-[19px]" : "text-[25px]"}>{formatNumber(seat.guess)}</span>
              {seat.error !== null && <small>Δ {formatNumber(seat.error)}</small>}
            </div>
          )}
        </div>
      )}

      {(seat.guess === null || !seat.inHand) && (
        <div className="absolute bottom-2 right-3">
          <ChipStacks amount={seat.chips} startChips={view.startChips} size={34} />
        </div>
      )}

      <div className="absolute -top-5 right-1 flex gap-1">
        {marker.map((name) => (
          <img key={name} src={`/casino/${name}.svg`} alt={name} className="h-11 w-11" />
        ))}
      </div>
    </div>
  );
}

// embedded: laeuft in der TV-Seite, dort ist der Ton schon freigeschaltet.
export default function CasinoDisplay({ code, embedded = false }: { code: string; embedded?: boolean }) {
  const load = useCallback(() => api<CasinoView>(`/api/casino/state?code=${code}`), [code]);
  const { view, error, offset } = useCasino(code, load);
  const seconds = useTimer(view, offset);
  const [soundReady, setSoundReady] = useState(embedded);
  const [flights, setFlights] = useState<Flight[]>([]);
  const previous = useRef<CasinoView | null>(null);
  const { ref, scale } = useStageScale();
  useWakeLock(true);
  const volume = useContext(TvVolumes)?.effects ?? 100;

  useEffect(() => {
    Object.values(CASINO_SOUNDS).forEach(preloadSound);
  }, []);

  useEffect(() => {
    if (!view) return;
    const before = previous.current;
    previous.current = view;
    // Nach Neuladen oder Reconnect ist der erste Stand nur die Ausgangslage.
    if (!before) return;

    const seen = before.events.at(-1)?.seq || 0;
    const fresh = view.events.filter((event) => event.seq > seen);
    const last = fresh.at(-1);
    const name = last && EVENT_SOUNDS[last.type];
    if (name) {
      const sound = new Sound(CASINO_SOUNDS[name]);
      sound.volume = (0.8 * volume) / 100;
      sound.play().catch(() => {});
    }

    const seats = LAYOUTS[view.players.length] || [];
    const position = (id: string) => SLOTS[seats[view.players.findIndex((p) => p.id === id)]] || [CENTER.x, CENTER.y];
    const next: Flight[] = [];
    // Neue Einsaetze fliegen in den Pot.
    for (const seat of view.players) {
      const old = before.players.find((p) => p.id === seat.id)?.committed || 0;
      const added = seat.committed - (before.index === view.index ? old : 0);
      if (added > 0) {
        next.push({ key: `${view.version}-${seat.id}`, from: position(seat.id), to: [CENTER.x, CENTER.y], amount: added });
      }
    }
    // Die Auszahlung fliegt vom Pot zu den Gewinnern.
    if (before.phase === "payout" && view.phase === "hand_complete" && before.payout) {
      const won: Record<string, number> = { ...before.payout.refunds };
      for (const pot of before.payout.pots) {
        for (const [id, amount] of Object.entries(pot.shares)) won[id] = (won[id] || 0) + amount;
      }
      for (const [id, amount] of Object.entries(won)) {
        next.push({ key: `${view.version}-${id}`, from: [CENTER.x, CENTER.y], to: position(id), amount });
      }
    }
    if (next.length) {
      window.setTimeout(() => setFlights((current) => [...current, ...next]), 0);
      window.setTimeout(() => setFlights((current) => current.filter((f) => !next.includes(f))), 700);
    }
    // Nur neue Staende zaehlen, nicht das Verstellen der Lautstaerke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const name = (id: string) => view?.players.find((p) => p.id === id)?.name || "";
  const seats = view ? LAYOUTS[view.players.length] || [] : [];

  let banner = "";
  if (view) {
    const actor = view.players.find((p) => p.id === view.actor);
    if (view.paused) banner = "Pause";
    else if (view.phase === "guess") banner = "Gebt eure geheime Schätzung ab";
    else if (actor) {
      const toCall = Math.min(actor.chips, view.currentBet - actor.bet);
      banner = `${actor.name} ist am Zug${toCall > 0 ? ` · zum Mitgehen ${chips(toCall)}` : ""}`;
    } else if (view.phase === "betting") banner = "Setzrunde abgeschlossen";
    else if (view.phase === "hint") banner = `Hinweis ${view.hints.length}`;
    else if (view.phase === "showdown") banner = "Showdown";
    else if (view.payout) {
      const winners = [...new Set(view.payout.pots.flatMap((p) => p.winners))].map(name);
      banner = winners.length ? `${winners.join(" und ")} ${winners.length > 1 ? "gewinnen" : "gewinnt"}` : "";
    }
  }

  const subtitle = !view
    ? ""
    : view.phase === "betting"
      ? `Setzrunde ${view.round} / 3`
      : view.phase === "lobby"
        ? "Lobby"
        : view.phase === "finished"
          ? "Endstand"
          : `Blinds ${chips(view.small)} / ${chips(view.big)}`;

  return (
    <main data-accent="quiz-casino" className={`bq matte relative overflow-hidden text-white ${embedded ? "h-full min-h-dvh" : "h-dvh"}`}>
      <div ref={ref} className="absolute inset-0">
        <div
          className="absolute left-1/2 top-1/2"
          style={{
            width: WIDTH,
            height: HEIGHT,
            transform: `translate(-50%, -50%) scale(${scale})`,
            visibility: scale ? "visible" : "hidden",
          }}
        >
          <header className="absolute inset-x-[50px] top-[22px] flex items-baseline justify-between border-b border-slate-700 pb-4">
            <p className="f-title text-[56px] text-cyan-300">Quiz Casino</p>
            <p className="f-num text-[28px] uppercase">
              {view && view.phase !== "lobby" && view.phase !== "finished" ? `Runde ${view.index + 1} / ${view.total}` : code}
            </p>
          </header>
          <p className="absolute inset-x-0 top-[112px] text-center text-[24px] font-bold uppercase tracking-[0.18em] text-slate-400">
            {subtitle}
          </p>

          {!view && <p className="absolute inset-x-0 top-[500px] text-center text-4xl">{error || "Spiel wird geladen …"}</p>}

          {view && view.phase !== "finished" && (
            <img src="/casino/poker-table.svg" alt="" className="absolute left-[60px] top-[170px] h-[836px] w-[1800px]" />
          )}

          {view?.phase === "lobby" && (
            <div className="absolute inset-x-0 top-[350px] flex flex-col items-center gap-3 text-center">
              <h1 className="f-title text-[46px]">Nehmt Platz</h1>
              <div className="rounded-xl bg-white p-3">
                <QRCode value={`${window.location.origin}/casino/join?room=${code}`} size={230} />
              </div>
              <p className="f-num text-[60px] leading-none tracking-[0.12em]">{code}</p>
              <p className="text-[22px] text-slate-400">{window.location.host}/casino/join</p>
            </div>
          )}

          {view && view.phase !== "lobby" && view.phase !== "finished" && (
            <>
              <div className="absolute left-[450px] top-[345px] flex h-[240px] w-[1020px] flex-col items-center gap-3 text-center">
                <p className="text-[21px] font-bold uppercase tracking-[0.18em] text-cyan-300">
                  Schätzfrage{view.category && ` · ${view.category}`}
                </p>
                <h1 className={`font-bold leading-tight ${view.question.length > 90 ? "text-[32px]" : "text-[42px]"}`}>
                  {view.question}
                </h1>
                {view.answer !== null ? (
                  <p data-testid="solution" className="casino-flip f-num text-[54px] leading-none text-cyan-300">
                    {formatNumber(view.answer)} {view.unit}
                  </p>
                ) : (
                  <div className="flex w-[790px] flex-col gap-2">
                    {view.hints.map((hint, index) => (
                      <p key={hint} className="casino-flip rounded-md border border-[#4d6b52] bg-[#1c3327] px-5 py-2 text-left text-[23px] leading-snug">
                        <span className="mr-3 text-[17px] font-bold uppercase text-cyan-300">Hinweis {index + 1}</span>
                        {hint}
                      </p>
                    ))}
                  </div>
                )}
              </div>
              <div className="absolute left-[610px] top-[590px] flex h-[200px] w-[700px] flex-col items-center justify-end">
                {view.imageUrl && !view.hints.length && view.answer === null ? (
                  <img src={view.imageUrl} alt="" className="mb-2 max-h-[100px] rounded" />
                ) : (
                  <ChipStacks amount={view.pot} startChips={view.startChips} size={54} />
                )}
                <p className="mt-2 text-[20px] font-bold uppercase tracking-[0.18em] text-cyan-300">Aktueller Pot</p>
                <p data-testid="pot" className="f-num text-[54px] leading-none">{chips(view.pot)}</p>
                {view.pots.length > 1 && (
                  <p className="mt-1 text-[19px] text-slate-200">
                    {view.pots
                      .map((p, i) => `${!i ? "Main Pot" : view.pots.length > 2 ? `Side Pot ${i}` : "Side Pot"}: ${chips(p.amount)}`)
                      .join(" · ")}
                  </p>
                )}
              </div>
            </>
          )}

          {view?.phase === "finished" ? (
            <ol className="absolute left-[560px] top-[200px] flex w-[800px] flex-col gap-3">
              {view.ranking.map((row) => (
                <li
                  key={row.id}
                  className={`casino-flip flex items-center justify-between rounded-lg border px-8 py-3 text-[32px] ${row.place === 1 ? "border-cyan-300 bg-slate-800 text-cyan-300" : "border-slate-700 bg-slate-900"}`}
                >
                  <span className="font-bold">
                    {row.place}. {row.name}
                  </span>
                  <span className="f-num">{chips(row.score)}</span>
                </li>
              ))}
            </ol>
          ) : (
            view?.players.map((seat, index) => (
              <Seat key={seat.id} seat={seat} view={view} position={SLOTS[seats[index]]} />
            ))
          )}

          {flights.map((flight) => (
            <div
              key={flight.key}
              className="casino-flight pointer-events-none absolute"
              style={
                {
                  left: flight.from[0] - 30,
                  top: flight.from[1] - 20,
                  "--dx": `${flight.to[0] - flight.from[0]}px`,
                  "--dy": `${flight.to[1] - flight.from[1]}px`,
                } as React.CSSProperties
              }
            >
              <ChipStacks amount={flight.amount} startChips={view?.startChips || 1000} size={52} />
            </div>
          ))}

          {view && view.phase !== "lobby" && view.phase !== "finished" && (
            <p data-testid="banner" className="absolute inset-x-0 bottom-[14px] text-center text-[28px] font-bold uppercase tracking-wider text-cyan-300">
              {banner}
              {seconds !== null && ` · ${seconds} s`}
            </p>
          )}
        </div>
      </div>

      {!soundReady && (
        <button
          type="button"
          onClick={() => {
            setSoundReady(true);
            document.documentElement.requestFullscreen?.().catch(() => {});
          }}
          className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-4 bg-black/90"
        >
          <img src="/logo.png" alt="" className="w-64" />
          <span className="animate-pulse text-xl font-bold uppercase tracking-[0.3em]">Klicken für Ton und Vollbild</span>
        </button>
      )}
    </main>
  );
}
