"use client";

import { useEffect, useRef } from "react";
import { mediaKind } from "@/lib/bluff/questions";
import { ranking } from "@/lib/bluff/engine";
import type { AnswerView, BluffView } from "@/lib/bluff/view";

export function Media({
  url,
  playing,
  restart,
}: {
  url: string;
  playing: boolean;
  restart: number;
}) {
  const ref = useRef<HTMLMediaElement | null>(null);
  const kind = mediaKind(url);

  useEffect(() => {
    if (ref.current) ref.current.currentTime = 0;
  }, [restart, url]);

  useEffect(() => {
    const media = ref.current;
    if (!media) return;
    if (playing) media.play().catch(() => {});
    else media.pause();
  }, [playing, restart, url]);

  const attach = (element: HTMLMediaElement | null) => {
    ref.current = element;
  };

  if (kind === "image") {
    return <img src={url} alt="" className="mx-auto h-full min-h-0 max-w-full object-contain" />;
  }
  if (kind === "video") {
    return <video ref={attach} src={url} playsInline className="mx-auto h-full min-h-0 max-w-full" />;
  }
  if (kind === "audio") {
    return (
      <div className="flex h-full items-center justify-center">
        <audio ref={attach} src={url} />
        <span className={`text-7xl ${playing ? "animate-pulse" : "opacity-50"}`}>🔊</span>
      </div>
    );
  }
  return null;
}

// Eine Antwortkarte fuer Display und Host.
export function AnswerCard({
  answer,
  onClick,
}: {
  answer: AnswerView;
  onClick?: () => void;
}) {
  const shown = answer.revealed;
  const truth = shown && answer.truth;
  const style = truth
    ? "border-green-400 bg-green-500/20 shadow-[0_0_30px_rgba(34,197,94,0.5)]"
    : shown
      ? "border-amber-400 bg-amber-500/15"
      : "border-cyan-400/50 bg-slate-900";

  const body = (
    <>
      <div className="bluff-text font-black uppercase">{answer.text}</div>
      {shown && (
        <div className="bluff-pop mt-1 font-bold">
          {truth ? (
            <span className="text-green-300">✓ Richtige Antwort</span>
          ) : (
            <span className="text-amber-300">
              Bluff von {answer.author}
              {answer.points ? ` · +${answer.points}` : " · niemand getäuscht"}
            </span>
          )}
        </div>
      )}
      {Boolean(answer.voters?.length) && (
        <div className="mt-2 flex flex-wrap justify-center gap-1">
          {answer.voters!.map((name) => (
            <span key={name} className="bluff-pop rounded-full bg-cyan-400 px-3 py-0.5 text-[0.9em] font-black text-slate-950">
              {name}
              {truth ? " +100" : ""}
            </span>
          ))}
        </div>
      )}
    </>
  );
  const className = `flex min-h-0 w-full flex-col items-center justify-center rounded-2xl border-2 px-3 py-2 text-center transition-all duration-500 ${style}`;

  return onClick ? (
    <button type="button" onClick={onClick} className={`${className} cursor-pointer hover:border-amber-300`}>
      {body}
    </button>
  ) : (
    <div data-testid="answer" data-revealed={Boolean(shown)} className={className}>
      {body}
    </div>
  );
}

export function FinalRanking({ view }: { view: BluffView }) {
  const rows = ranking(view.players);
  const winners = rows.filter((p) => p.place === 1).map((p) => p.name);

  return (
    <div className="flex w-full flex-col items-center gap-4 text-center">
      <p className="font-bold uppercase tracking-[0.3em] text-cyan-300">Spielende</p>
      <h2 className="bluff-pop text-4xl font-black text-amber-300 sm:text-6xl">🏆 {winners.join(" & ")}</h2>
      <ol className="grid w-full max-w-md gap-2">
        {rows.map((row) => (
          <li
            key={row.id}
            className={`flex justify-between gap-4 rounded-xl border-2 px-5 py-2 text-xl font-bold ${
              row.place === 1 ? "border-amber-300 bg-amber-300/10" : "border-slate-700"
            }`}
          >
            <span>
              {row.place}. {row.name}
            </span>
            <span>{row.score} Punkte</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
