"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { formatValue } from "@/lib/higherLower/engine";
import type { HlCard, HlView } from "@/lib/higherLower/view";

// Karten gleiten von ihrer alten an die neue Stelle, auch von unten auf den
// Zeitstrahl.
function useSlide(container: React.RefObject<HTMLDivElement | null>, layout: string) {
  const positions = useRef(new Map<string, DOMRect>());

  useLayoutEffect(() => {
    const cards = container.current?.querySelectorAll<HTMLElement>("[data-card]") ?? [];
    const next = new Map<string, DOMRect>();

    cards.forEach((card) => {
      card.getAnimations().forEach((animation) => animation.finish());
      const box = card.getBoundingClientRect();
      const before = positions.current.get(card.dataset.card!);
      next.set(card.dataset.card!, box);
      if (!before || !box.width) return;

      const x = before.left - box.left;
      const y = before.top - box.top;
      if (Math.abs(x) < 2 && Math.abs(y) < 2) return;

      card.animate(
        [
          {
            transformOrigin: "top left",
            transform: `translate(${x}px, ${y}px) scale(${before.width / box.width})`,
            zIndex: 20,
          },
          { transformOrigin: "top left", transform: "none", zIndex: 20 },
        ],
        { duration: 700, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
    });

    positions.current = next;
    // Nur wenn sich Karten verschieben, sonst braeche der Timer die Bewegung ab.
  }, [container, layout]);
}

function Card({ card, unit, className = "" }: { card: HlCard; unit: string; className?: string }) {
  return (
    <div
      className={`flex h-full w-full flex-col overflow-hidden rounded-xl border-2 bg-slate-900 ${className}`}
    >
      <div className="flex min-h-0 flex-1 items-center justify-center bg-slate-950/60">
        {card.image ? (
          <img src={card.image} alt="" className="h-full w-full object-contain" />
        ) : (
          <span className="text-[clamp(1.2rem,3vw,3rem)] font-black text-slate-600">
            {card.name.slice(0, 1)}
          </span>
        )}
      </div>
      <div className="hl-name px-1 py-1 text-center font-bold leading-tight">{card.name}</div>
      {card.value !== undefined && (
        <div className="hl-value bg-cyan-400 px-1 py-0.5 text-center font-black leading-tight text-slate-950">
          {formatValue(card.value, unit)}
        </div>
      )}
    </div>
  );
}

export default function Board({
  view,
  selected = "",
  onSelect,
  onPlace,
  wrongId = "",
  summary,
}: {
  view: HlView;
  selected?: string;
  // Nur beim Host gesetzt.
  onSelect?: (id: string) => void;
  onPlace?: (position: number) => void;
  wrongId?: string;
  // Nach der Aufloesung anstelle der Antwortkarten.
  summary?: ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  useSlide(container, [...view.placed, ...view.open].map((card) => card.id).join() + view.placed.length);
  const active = view.phase === "playing";
  const unit = view.set.unit;

  const gap = (position: number): ReactNode => {
    // Im aufgeloesten Board gibt es nichts mehr einzufuegen.
    if (view.phase === "revealed") return null;
    const ready = active && Boolean(selected) && Boolean(onPlace);
    const label = `Position ${position + 1}`;
    const className = `hl-gap flex shrink-0 items-center justify-center self-center rounded-full border-2 font-black ${
      ready
        ? "cursor-pointer border-amber-300 bg-amber-300 text-slate-950 animate-pulse"
        : "border-cyan-400/60 bg-slate-950 text-cyan-300"
    }`;

    return onPlace ? (
      <button
        type="button"
        key={`gap-${position}`}
        aria-label={label}
        disabled={!ready}
        onClick={() => onPlace(position)}
        className={className}
      >
        +
      </button>
    ) : (
      <span key={`gap-${position}`} className={className}>
        +
      </span>
    );
  };

  return (
    <div ref={container} className="flex h-full min-h-0 flex-col gap-[1.5vh]">
      <div className="relative flex min-h-0 flex-[5] flex-col justify-center">
        <div className="hl-line pointer-events-none absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full" />
        <div data-testid="timeline" className="relative flex h-full items-center justify-center gap-[0.35vw]">
          {gap(0)}
          {view.placed.flatMap((card, index) => [
            <div key={card.id} data-card={card.id} className="hl-slot min-w-0">
              <Card card={card} unit={unit} className={card.missed ? "border-dashed border-amber-400" : "border-cyan-400/70"} />
            </div>,
            gap(index + 1),
          ])}
        </div>
        <div className="flex justify-between px-1 text-xs font-bold uppercase tracking-widest text-slate-400">
          <span>← tiefer</span>
          <span>höher →</span>
        </div>
      </div>

      <div
        data-testid="open-cards"
        className="hl-open-row mx-auto flex min-h-0 w-full flex-[5] flex-wrap content-center items-stretch justify-center gap-[0.8vw]"
      >
        {view.phase === "revealed" && summary}
        {view.open.map((card) => {
          const chosen = selected === card.id;
          const body = (
            <Card
              card={card}
              unit={unit}
              className={
                chosen
                  ? "border-amber-300 shadow-[0_0_24px_#fbbf24]"
                  : wrongId === card.id
                    ? "hl-wrong-card border-slate-600"
                    : "border-slate-600"
              }
            />
          );

          return onSelect ? (
            <button
              type="button"
              key={card.id}
              data-card={card.id}
              aria-pressed={chosen}
              disabled={!active}
              onClick={() => onSelect(chosen ? "" : card.id)}
              className="hl-open cursor-pointer"
            >
              {body}
            </button>
          ) : (
            <div key={card.id} data-card={card.id} className="hl-open">
              {body}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Players({
  view,
  children,
}: {
  view: HlView;
  // Zusatzknoepfe je Spieler (Host).
  children?: (playerId: string) => ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-stretch justify-center gap-3">
      {view.players.map((player, index) => {
        const out = player.lives === 0;
        const turn = view.phase === "playing" && index === view.turn;
        const hearts = Math.max(view.maxLives, player.lives);

        return (
          <div
            key={player.id}
            data-testid={`player-${player.name}`}
            data-turn={turn}
            className={`min-w-36 rounded-2xl border-2 px-4 py-2 text-center transition-all duration-500 ${
              turn ? "scale-105 border-cyan-300 bg-cyan-500/20 quiz-glow" : "border-slate-700 bg-slate-900/70"
            } ${out ? "opacity-40 grayscale" : ""}`}
          >
            <div className="flex items-baseline justify-center gap-2">
              <span className="text-xl font-black">{player.name}</span>
              <span className="text-sm font-bold text-amber-300">{player.points} P</span>
            </div>
            <div className="text-2xl leading-none" aria-label={`${player.lives} Leben`}>
              {Array.from({ length: hearts }, (_, heart) => (
                <span
                  key={heart}
                  className={`inline-block px-0.5 ${heart < player.lives ? "text-rose-500" : "hl-lost text-slate-600"}`}
                >
                  {heart < player.lives ? "♥" : "♡"}
                </span>
              ))}
            </div>
            {out && <div className="text-xs font-black uppercase tracking-widest">Raus</div>}
            {children?.(player.id)}
          </div>
        );
      })}
    </div>
  );
}
