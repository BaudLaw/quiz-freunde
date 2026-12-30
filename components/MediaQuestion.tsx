"use client";

import { useEffect, useRef, useState } from "react";
import { runMediaCommand, type MediaCommand } from "@/lib/media";

// Video oder Audio bleibt waehrend Buzzern und Antworten eingebunden, damit es
// an der gleichen Stelle weiterlaeuft.
export default function MediaQuestion({
  src,
  kind,
  imageSrc,
  onImageClick,
  playing,
  command,
  volume = 100,
}: {
  src: string;
  kind: "video" | "audio";
  imageSrc?: string;
  onImageClick?: () => void;
  playing: boolean;
  command?: MediaCommand | null;
  volume?: number;
}) {
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  const [needsClick, setNeedsClick] = useState(false);
  const [sounding, setSounding] = useState(false);
  // Befehle, die schon vor dieser Frage gesendet wurden, gelten nicht.
  const lastCommandRef = useRef(command?.id);

  useEffect(() => {
    if (mediaRef.current) mediaRef.current.volume = volume / 100;
  }, [volume, src]);

  useEffect(() => {
    const media = mediaRef.current;
    if (!media) return;

    if (!playing) {
      media.pause();
    } else if (kind === "video" && !media.ended) {
      // MP3 startet nur der Host, Videos laufen von selbst.
      // Browser blockieren Ton ohne vorherigen Klick auf der Seite.
      media.play().then(
        () => setNeedsClick(false),
        (error) => setNeedsClick(error?.name === "NotAllowedError")
      );
    }
  }, [playing, src, kind]);

  useEffect(() => {
    const media = mediaRef.current;
    if (!media || !command?.id || command.id === lastCommandRef.current) return;

    lastCommandRef.current = command.id;
    runMediaCommand(media, command).catch((error) =>
      setNeedsClick(error?.name === "NotAllowedError")
    );
  }, [command]);

  const setRef = (element: HTMLMediaElement | null) => {
    mediaRef.current = element;
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-4">
      {kind === "video" ? (
        <div className="relative min-h-0 w-full flex-1">
          <video
            ref={setRef}
            src={src}
            playsInline
            preload="auto"
            className="absolute inset-0 h-full w-full object-contain"
          />
        </div>
      ) : (
        <>
          {imageSrc && (
            <div className="relative min-h-0 w-full flex-1">
              <img
                src={imageSrc}
                alt="Quizbild"
                onClick={onImageClick}
                className="absolute inset-0 h-full w-full cursor-zoom-in object-contain"
              />
            </div>
          )}
          {!imageSrc && <SoundWave moving={sounding} />}
          <audio
            ref={setRef}
            src={src}
            controls
            preload="auto"
            className="w-full max-w-xl"
            onPlaying={() => setSounding(true)}
            onPause={() => setSounding(false)}
            onEnded={() => setSounding(false)}
          />
        </>
      )}

      {needsClick && (playing || kind === "audio") && (
        <button
          type="button"
          onClick={() => {
            mediaRef.current?.play();
            setNeedsClick(false);
          }}
          className="absolute rounded-2xl bg-cyan-500 px-8 py-4 text-3xl font-black text-black"
        >
          ▶ Abspielen
        </button>
      )}
    </div>
  );
}

// Reine Animation: bewegt sich, solange der Ton laeuft, und bleibt sonst stehen.
function SoundWave({ moving }: { moving: boolean }) {
  return (
    <div
      aria-hidden
      data-moving={moving}
      className="flex h-48 min-h-0 w-full max-w-4xl items-center justify-center gap-2"
    >
      {Array.from({ length: 40 }, (_, i) => (
        <span
          key={i}
          className="w-3 rounded-full bg-cyan-400"
          style={{
            height: `${30 + ((i * 37) % 70)}%`,
            animation: `soundwave ${0.6 + ((i * 7) % 9) / 10}s ease-in-out ${-((i * 13) % 17) / 10}s infinite alternate`,
            animationPlayState: moving ? "running" : "paused",
          }}
        />
      ))}
    </div>
  );
}
