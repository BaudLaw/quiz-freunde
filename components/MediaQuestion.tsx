"use client";

import { useEffect, useRef, useState } from "react";

// Video oder Audio bleibt waehrend Buzzern und Antworten eingebunden, damit es
// an der gleichen Stelle weiterlaeuft.
export default function MediaQuestion({
  src,
  kind,
  imageSrc,
  onImageClick,
  playing,
}: {
  src: string;
  kind: "video" | "audio";
  imageSrc?: string;
  onImageClick?: () => void;
  playing: boolean;
}) {
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  const [needsClick, setNeedsClick] = useState(false);

  useEffect(() => {
    const media = mediaRef.current;
    if (!media) return;

    if (!playing) {
      media.pause();
    } else if (!media.ended) {
      // Browser blockieren Ton ohne vorherigen Klick auf der Seite.
      media.play().then(
        () => setNeedsClick(false),
        (error) => setNeedsClick(error?.name === "NotAllowedError")
      );
    }
  }, [playing, src]);

  const setRef = (element: HTMLMediaElement | null) => {
    mediaRef.current = element;
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-4">
      {kind === "video" ? (
        <video
          ref={setRef}
          src={src}
          playsInline
          preload="auto"
          className="min-h-0 max-h-full max-w-full rounded-3xl border-4 border-cyan-400/60"
        />
      ) : (
        <>
          {imageSrc && (
            <img
              src={imageSrc}
              alt="Quizbild"
              onClick={onImageClick}
              className="min-h-0 max-h-full max-w-full cursor-zoom-in rounded-3xl border-4 border-slate-700 object-contain"
            />
          )}
          <audio ref={setRef} src={src} controls preload="auto" className="w-full max-w-xl" />
        </>
      )}

      {needsClick && playing && (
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
