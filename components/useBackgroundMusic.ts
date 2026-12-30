"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

type Track = "lobby" | "board" | "question";

const FILES: Record<Track, string> = {
  lobby: "/sounds/lobby_loop.mp3",
  board: "/sounds/board_loop.mp3",
  question: "/sounds/question_music.mp3",
};

function trackFor(state: string | undefined): Track | null {
  if (state === "lobby") return "lobby";
  if (state === "board") return "board";
  if (
    state === "question" ||
    state === "buzzing_open" ||
    state === "player_answering" ||
    state === "solution"
  ) {
    return "question";
  }
  return null;
}

// Laeuft gerade ein MP3 oder Video mit Ton?
function isSounding(media: HTMLMediaElement) {
  if (media.paused || media.ended) return false;

  // Stumme Videos (z. B. Pixel-Reveals) behalten die Musik im Hintergrund.
  const video = media as HTMLVideoElement & {
    webkitAudioDecodedByteCount?: number;
  };
  return !(
    media.tagName === "VIDEO" &&
    media.currentTime > 0.5 &&
    video.webkitAudioDecodedByteCount === 0
  );
}

export function useBackgroundMusic(
  state: string | undefined,
  volume: number,
  solutionAudioRef: RefObject<HTMLAudioElement | null>
) {
  const tracks = useRef<Record<Track, HTMLAudioElement> | null>(null);
  const current = useRef({ state, volume });
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    current.current = { state, volume };
  }, [state, volume]);

  useEffect(() => {
    const create = (track: Track) => {
      const audio = new Audio(FILES[track]);
      audio.loop = true;
      return audio;
    };
    const created = {
      lobby: create("lobby"),
      board: create("board"),
      question: create("question"),
    };
    tracks.current = created;
    let previous: Track | null = null;

    function update() {
      const wanted = trackFor(current.current.state);

      // Lobby- und Fragenmusik beginnen jedes Mal von vorne.
      if (previous !== wanted && previous && previous !== "board") {
        created[previous].currentTime = 0;
      }
      previous = wanted;

      const otherSound =
        Array.from(
          document.querySelectorAll<HTMLMediaElement>("main video, main audio")
        ).some(isSounding) ||
        (!!solutionAudioRef.current && isSounding(solutionAudioRef.current));

      for (const [name, audio] of Object.entries(created)) {
        audio.volume = current.current.volume / 100;

        if (name !== wanted || otherSound) {
          if (!audio.paused) audio.pause();
        } else if (audio.paused) {
          // Browser erlauben Ton erst nach einem Klick auf der Seite.
          audio.play().then(
            () => setBlocked(false),
            (error) => {
              if (error?.name === "NotAllowedError") setBlocked(true);
            }
          );
        }
      }
    }

    const interval = setInterval(update, 250);
    window.addEventListener("pointerdown", update);

    return () => {
      clearInterval(interval);
      window.removeEventListener("pointerdown", update);
      Object.values(created).forEach((audio) => audio.pause());
    };
  }, [solutionAudioRef]);

  return blocked;
}
