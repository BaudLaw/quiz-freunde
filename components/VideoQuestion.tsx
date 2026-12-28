"use client";

import { useEffect, useRef, useState } from "react";

// Bleibt waehrend Buzzern und Antworten eingebunden, damit das Video an der
// gleichen Stelle weiterlaeuft.
export default function VideoQuestion({
  src,
  playing,
}: {
  src: string;
  playing: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [needsClick, setNeedsClick] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!playing) {
      video.pause();
    } else if (!video.ended) {
      // Browser blockieren Ton ohne vorherigen Klick auf der Seite.
      video.play().then(
        () => setNeedsClick(false),
        (error) => setNeedsClick(error?.name === "NotAllowedError")
      );
    }
  }, [playing, src]);

  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center">
      <video
        ref={videoRef}
        src={src}
        playsInline
        preload="auto"
        className="max-h-full max-w-full rounded-3xl border-4 border-cyan-400/60"
      />

      {needsClick && playing && (
        <button
          type="button"
          onClick={() => {
            videoRef.current?.play();
            setNeedsClick(false);
          }}
          className="absolute rounded-2xl bg-cyan-500 px-8 py-4 text-3xl font-black text-black"
        >
          ▶ Video starten
        </button>
      )}
    </div>
  );
}
