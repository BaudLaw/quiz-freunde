"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

type Track = "intro" | "lobby" | "board" | "question";

const FILES: Record<Track, string> = {
  intro: "/sounds/intro_music.mp3",
  lobby: "/sounds/lobby_loop.mp3",
  board: "/sounds/board_loop.mp3",
  question: "/sounds/question_music.mp3",
};

const STEP_MS = 50;
const FADE_MS = 1200;
// Vor einem MP3 oder Video wird die Musik schneller leiser.
const DUCK_MS = 500;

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
  solutionAudioRef: RefObject<HTMLAudioElement | null>,
  // Fragen mit eigenem MP3 laufen ganz ohne Hintergrundmusik.
  hasQuestionAudio: boolean
) {
  const tracks = useRef<Record<Track, HTMLAudioElement> | null>(null);
  const current = useRef({ state, volume, hasQuestionAudio });
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    current.current = { state, volume, hasQuestionAudio };
  }, [state, volume, hasQuestionAudio]);

  useEffect(() => {
    const create = (track: Track) => {
      const audio = new Audio(FILES[track]);
      // Das Intro laeuft nur einmal, danach uebernimmt die Lobbymusik.
      audio.loop = track !== "intro";
      return audio;
    };
    const created = {
      intro: create("intro"),
      lobby: create("lobby"),
      board: create("board"),
      question: create("question"),
    };
    tracks.current = created;
    let previous: Track | null = null;
    // Ein-/Ausblendstand je Lied, 0 bis 1.
    const gain: Record<Track, number> = { intro: 0, lobby: 0, board: 0, question: 0 };
    let last = performance.now();
    // Nach einer Blockade durch den Browser nicht in jedem Takt neu versuchen.
    let retryAt = 0;

    let introDone = false;

    function update() {
      let wanted = trackFor(current.current.state);
      // Das Intro gibt es nur vor dem Spiel, nicht bei der Rueckkehr zur Lobby.
      if (
        created.intro.ended ||
        created.intro.error ||
        (wanted && wanted !== "lobby")
      ) {
        introDone = true;
      }
      if (wanted === "lobby" && !introDone) wanted = "intro";
      if (wanted === "question" && current.current.hasQuestionAudio) {
        wanted = null;
      }

      // Lobby- und Fragenmusik beginnen jedes Mal von vorne.
      if (
        wanted &&
        wanted !== previous &&
        wanted !== "board" &&
        created[wanted].paused
      ) {
        created[wanted].currentTime = 0;
      }
      previous = wanted;

      const now = performance.now();
      const elapsed = now - last;
      last = now;

      const otherSound =
        Array.from(
          document.querySelectorAll<HTMLMediaElement>("main video, main audio")
        ).some(isSounding) ||
        (!!solutionAudioRef.current && isSounding(solutionAudioRef.current));

      for (const name of Object.keys(created) as Track[]) {
        const audio = created[name];
        const on = name === wanted && !otherSound;
        const step = elapsed / (otherSound ? DUCK_MS : FADE_MS);

        // Das Intro beginnt sofort in voller Lautstaerke.
        if (on && name === "intro") gain[name] = 1;
        else if (on && !audio.paused) gain[name] = Math.min(1, gain[name] + step);
        if (!on) gain[name] = Math.max(0, gain[name] - step);
        audio.volume = (gain[name] * current.current.volume) / 100;

        if (!on) {
          if (gain[name] === 0 && !audio.paused) audio.pause();
        } else if (audio.paused && now >= retryAt) {
          // Browser erlauben Ton erst nach einem Klick auf der Seite.
          audio.play().then(
            () => setBlocked(false),
            (error) => {
              retryAt = performance.now() + 1000;
              if (error?.name !== "NotAllowedError") return;
              setBlocked(true);
            }
          );
        }
      }
    }

    const interval = setInterval(update, STEP_MS);
    const retry = () => {
      retryAt = 0;
      update();
    };
    window.addEventListener("pointerdown", retry);

    return () => {
      clearInterval(interval);
      window.removeEventListener("pointerdown", retry);
      Object.values(created).forEach((audio) => audio.pause());
    };
  }, [solutionAudioRef]);

  return blocked;
}
