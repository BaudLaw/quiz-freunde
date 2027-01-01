"use client";

import {
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { selectHostedQuestion } from "@/lib/hostAdmin";
import { getGameRoomData } from "@/lib/gameRoom";
import AnswerOptions from "@/components/AnswerOptions";
import MediaQuestion from "@/components/MediaQuestion";
import TeamBoards from "@/components/TeamBoards";
import { preloadSound, Sound } from "@/lib/sound";
import { JACKPOT_REVEAL_MS, questionValue } from "@/lib/jackpot";
import { useBackgroundMusic } from "@/components/useBackgroundMusic";
import { normalizeVolumes } from "@/lib/volumes";
import { hasTeams } from "@/lib/teams";
import { isVideoUrl, runMediaCommand } from "@/lib/media";
import QRCode from "react-qr-code";
import { rectInFrame } from "@/lib/tv/frame";
import { TvVolumes } from "@/components/tv/volume";


export default function JeopardyDisplay({ roomCode }: { roomCode: string }) {
  const [room, setRoom] = useState<any>(null);
  const [question, setQuestion] = useState<any>(null);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [buzzedNames, setBuzzedNames] = useState<string[]>([]);
  const [allQuestions, setAllQuestions] = useState<any[]>([]);
  const lastBuzzCountRef = useRef(0);
  const [flash, setFlash] = useState("");
  const lastFeedbackRef = useRef("");
  const [zoomCard, setZoomCard] = useState<any>(null);
  const [zoomedImage, setZoomedImage] = 
  useState<string | null>(null);
  const [timeLeft, setTimeLeft] =
  useState(0);
  const timerAudioRef = useRef<Sound | null>(null);
  const isVideoQuestion = isVideoUrl(question?.image_url);
  // Diese Medien laufen ueber Buzzern und Antworten hinweg weiter.
  const keepsMedia = isVideoQuestion || !!question?.audio_url;
  const mediaRunning =
    keepsMedia &&
    (room?.game_state === "question" || room?.game_state === "buzzing_open");
  // Fuer die Animation beim Waehlen einer Frage (hier oder beim Host).
  const shownStateRef = useRef("");
  const holdUntilRef = useRef(0);
  const loadDataRef = useRef<() => void>(() => {});
  const boardSelectSound =
  useRef<Sound | null>(null);
  const winnerSoundRef =
  useRef<Sound | null>(null);

  const applauseSoundRef =
  useRef<Sound | null>(null);
  const timerEndPlayedRef = useRef(false);
  const solutionAudioPlayedRef = useRef("");

const solutionAudioRef =
  useRef<HTMLAudioElement | null>(null);
  

  useEffect(() => {
    async function loadData() {
      const { data, error } = await getGameRoomData({
        roomCode,
        allQuestions: true,
      });

      if (error) {
        console.error("DISPLAY ROOM DATA ERROR", error);
        return;
      }

      if (!data?.room) {
        setRoom(null);
        setQuestion(null);
        setLeaderboard([]);
        setAllQuestions([]);
        return;
      }

      const roomData = data.room as any;

      // Neue Frage: erst die Karte zoomen, dann die Frage zeigen.
      if (Date.now() < holdUntilRef.current) return;

      const opensQuestion =
        shownStateRef.current === "board" &&
        ["question", "buzzing_open"].includes(roomData.game_state);

      if (opensQuestion && !holdUntilRef.current) {
        const card = document.querySelector(
          `[data-question-number="${roomData.current_question}"]`
        );
        const selected = data.question as any;

        if (card && selected) {
          const jackpot = Boolean(selected.is_jackpot);
          const holdMs = jackpot ? JACKPOT_REVEAL_MS : 1150;
          holdUntilRef.current = Date.now() + holdMs;

          if (boardSelectSound.current) {
            boardSelectSound.current.currentTime = 0;
            boardSelectSound.current.play().catch(() => {});
          }

          setZoomCard({
            category: selected.category,
            points: questionValue(selected),
            jackpot,
            rect: rectInFrame(card),
          });
          setTimeout(loadData, holdMs + 50);
          return;
        }
      }

      if (holdUntilRef.current) {
        holdUntilRef.current = 0;
        // Die goldene Karte stand schon lange genug.
        const linger = (data.question as any)?.is_jackpot ? 0 : 1000;
        setTimeout(() => setZoomCard(null), linger);
      }
      shownStateRef.current = roomData.game_state;

      if (
        roomData.game_state === "finished" &&
        room?.game_state !== "finished"
      ) {
        winnerSoundRef.current
          ?.play()
          .catch(() => {});

        applauseSoundRef.current
          ?.play()
          .catch(() => {});
      }

      setRoom(roomData);

      if (
  roomData.feedback &&
  roomData.feedback !== lastFeedbackRef.current
) {
  lastFeedbackRef.current = roomData.feedback;

  if (roomData.feedback === "correct") {
  setFlash("green");

  const audio = new Sound("/sounds/correct.mp3");
  audio.volume = volumesRef.current.effects / 100;

  audio.play().catch(() => {});
}

if (roomData.feedback === "wrong") {
  setFlash("red");

  const audio = new Sound("/sounds/wrong.mp3");
  audio.volume = volumesRef.current.effects / 100;

  audio.play().catch(() => {});
}

  setTimeout(() => {
    setFlash("");
  }, 20);
}

if (!roomData.feedback) {
  lastFeedbackRef.current = "";
}

const questionData = data.question;
const allQuestionsData = data.allQuestions;

setQuestion(questionData || null);
setAllQuestions(allQuestionsData || []);

console.log("DISPLAY ROOM", roomCode);
console.log("DISPLAY CURRENT QUESTION", roomData.current_question);
console.log("DISPLAY ALL QUESTIONS", allQuestionsData);
console.log("DISPLAY CURRENT QUESTION DATA", questionData);

      setLeaderboard(data.leaderboard || []);
      setBuzzedNames((data.buzzes || []).map((buzz: any) => buzz.player_name));
      const buzzData = data.buzzes || [];

const buzzCount = buzzData?.length || 0;

// Vorgemerkte Buzzes bleiben still.
const newestBuzz = (buzzData[buzzData.length - 1] as any)?.player_name;
const buzzRoom = data.room as any;

if (
  buzzCount > lastBuzzCountRef.current &&
  (buzzRoom?.game_state === "buzzing_open" ||
    (buzzRoom?.game_state === "player_answering" &&
      buzzRoom?.active_player === newestBuzz))
) {
  const audio = new Sound("/sounds/buzz.mp3");
  audio.volume = volumesRef.current.effects / 100;

  audio.play().catch(() => {});

}

lastBuzzCountRef.current = buzzCount;

    }

    loadDataRef.current = loadData;
    loadData();

    const interval = setInterval(loadData, mediaRunning ? 300 : 1000);

    return () => clearInterval(interval);
  }, [roomCode, mediaRunning]);

  // Lautstaerken vom Admin; der Ref ist fuer neu erzeugte Toene.
  const tvVolumes = useContext(TvVolumes);
  const volumes = tvVolumes ?? normalizeVolumes(room?.media_command?.volumes);
  const volumesRef = useRef(volumes);
  volumesRef.current = volumes;

useEffect(() => {
  const interval = setInterval(() => {
    if (!room?.timer_end) {
      setTimeLeft(0);
      return;
    }

    const remaining =
      Math.max(
        0,
        Math.floor(
          (room.timer_end - Date.now()) / 1000
        )
      );

    setTimeLeft(remaining);
  }, 200);

  return () => clearInterval(interval);
}, [room]);

useEffect(() => {
  if (timeLeft > 0) {
    if (!timerAudioRef.current) {
      timerAudioRef.current = new Sound("/sounds/timer.mp3");
      timerAudioRef.current.loop = true;
      timerAudioRef.current.volume = volumesRef.current.tick / 100;

      timerAudioRef.current.play();
    }
  } else {
    if (timerAudioRef.current) {
      timerAudioRef.current.pause();
      timerAudioRef.current.currentTime = 0;
      timerAudioRef.current = null;
    }
  }
}, [timeLeft]);

useEffect(
  () => () => {
    timerAudioRef.current?.pause();
    solutionAudioRef.current?.pause();
    winnerSoundRef.current?.pause();
    applauseSoundRef.current?.pause();
  },
  []
);

useEffect(() => {
  // Alle Effekte vorab laden, damit sie ohne Verzoegerung starten.
  for (const name of ["buzz", "correct", "wrong", "timer", "timer_end"]) {
    preloadSound(`/sounds/${name}.mp3`);
  }

  boardSelectSound.current =
    new Sound("/sounds/board_select.mp3");

  winnerSoundRef.current =
    new Sound("/sounds/winner_fanfare.mp3");

  applauseSoundRef.current =
    new Sound("/sounds/applause.mp3");

  winnerSoundRef.current.volume = 0.8;
  applauseSoundRef.current.volume = 0.45;
}, []);

useEffect(() => {
  if (!room?.timer_end) {
    timerEndPlayedRef.current = false;
    return;
  }

  if (timeLeft > 0) {
    timerEndPlayedRef.current = false;
    return;
  }

  const timerIsFinished =
    room.timer_end > 0 &&
    Date.now() >= room.timer_end;

  if (
    timerIsFinished &&
    !timerEndPlayedRef.current
  ) {
    timerEndPlayedRef.current = true;

    const audio = new Sound("/sounds/timer_end.mp3");

    audio.volume = (0.8 * volumesRef.current.effects) / 100;
    audio.play().catch(() => {});
  }
}, [timeLeft, room]);

// Das Loesungs-MP3 schon waehrend der Frage laden.
const preloadedSolutionRef = useRef<{
  url: string;
  audio: HTMLAudioElement;
} | null>(null);
useEffect(() => {
  const url = question?.solution_audio_url;
  if (!url) return;

  const audio = new Audio(url);
  audio.preload = "auto";
  preloadedSolutionRef.current = { url, audio };
}, [question?.solution_audio_url]);

useEffect(() => {
  if (
    room?.game_state === "solution" &&
    question?.solution_audio_url &&
    solutionAudioPlayedRef.current !==
      question.solution_audio_url
  ) {
    solutionAudioPlayedRef.current =
      question.solution_audio_url;

    if (solutionAudioRef.current) {
      solutionAudioRef.current.pause();
      solutionAudioRef.current.currentTime = 0;
    }

    const preloaded = preloadedSolutionRef.current;
    solutionAudioRef.current =
      preloaded?.url === question.solution_audio_url
        ? preloaded!.audio
        : new Audio(question.solution_audio_url!);

    solutionAudioRef.current.volume =
      (0.9 * volumesRef.current.media) / 100;
    solutionAudioRef.current
      .play()
      .catch(() => {});
  }

  if (room?.game_state !== "solution") {
    solutionAudioPlayedRef.current = "";
  }
}, [
  room?.game_state,
  question?.solution_audio_url,
]);

useEffect(() => {
  const solutionAudioState =
    room?.game_state === "solution";

  if (!solutionAudioState && solutionAudioRef.current) {
    solutionAudioRef.current.pause();
    solutionAudioRef.current.currentTime = 0;
  }
}, [room?.game_state]);

  useEffect(() => {
    const set = (audio: { volume: number } | null, value: number) => {
      if (audio) audio.volume = value / 100;
    };

    set(timerAudioRef.current, volumes.tick);
    set(boardSelectSound.current, volumes.effects);
    set(winnerSoundRef.current, 0.8 * volumes.effects);
    set(applauseSoundRef.current, 0.45 * volumes.effects);
    set(solutionAudioRef.current, 0.9 * volumes.media);
  }, [volumes.music, volumes.tick, volumes.effects, volumes.media]);

  const musicBlocked = useBackgroundMusic(
    room?.game_state,
    volumes.music,
    solutionAudioRef,
    !!question?.audio_url
  );

  // Befehle vom Admin fuer den Loesungston.
  const lastCommandRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    const command = room?.media_command;
    if (!room) return;
    const id = command?.id ?? 0;
    const first = lastCommandRef.current === undefined;
    if (id === lastCommandRef.current) return;
    lastCommandRef.current = id;
    if (!first && command && room.game_state === "solution" && solutionAudioRef.current) {
      runMediaCommand(solutionAudioRef.current, command).catch(() => {});
    }
  }, [room]);

  const teams = hasTeams(leaderboard);
  const showOptions = room?.options_question === room?.current_question;
  const mediaActive =
    keepsMedia &&
    ["question", "buzzing_open", "player_answering"].includes(room?.game_state);

  if (!room) {
    return (
      <main data-accent="jeopardy" className="bq min-h-screen bg-slate-950 text-white flex items-center justify-center">
        Laden...
      </main>
    );
  }

 const categories = [
  ...new Set(
    allQuestions.map(
      (q: any) => q.category
    )
  ),
].sort();

  return (
    <main data-accent="jeopardy" className="bq h-screen overflow-hidden bg-slate-950 text-white p-4">
      {musicBlocked && (
        <button
          type="button"
          className="fixed bottom-4 left-1/2 z-[1000] -translate-x-1/2 rounded-full bg-cyan-500 px-8 py-4 text-2xl font-black text-black shadow-2xl"
        >
          🔊 Ton einschalten
        </button>
      )}
      {room?.game_state === "lobby" && (
        <div className="pointer-events-none fixed right-8 top-18 z-50 flex h-32 w-32 items-center justify-center">
          <img
            src="/logo.png"
            alt="Logo"
            className="max-h-full max-w-full object-contain"
          />
        </div>
      )}

      {room?.game_state === "board" && (
        <div className="pointer-events-none fixed right-2 top-2 z-50 flex h-20 w-20 items-center justify-center">
          <img
            src="/logo.png"
            alt="Logo"
            className="max-h-full max-w-full object-contain"
          />
        </div>
      )}
      {timeLeft > 0 && (
  <div className="fixed right-8 top-8 z-50 flex h-36 w-36 items-center justify-center rounded-full border-4 border-cyan-300/60 quiz-glow bg-slate-950 text-6xl font-black text-cyan-300 quiz-glow shadow-2xl">
    {timeLeft}
  </div>
)}
      {zoomCard && (
  <div
    className={`quiz-card-zoom fixed z-40 flex items-center justify-center text-black shadow-2xl ${
      zoomCard.jackpot ? "jackpot-card" : "bg-cyan-500 quiz-glow"
    }`}
    style={{
      left: zoomCard.rect.left,
      top: zoomCard.rect.top,
      width: zoomCard.rect.width,
      height: zoomCard.rect.height,
    }}
  >
    <div className="text-center font-black">
      <p className="text-5xl">
        {zoomCard.category}
      </p>

      {zoomCard.jackpot && (
        <p className="my-4 text-6xl uppercase tracking-widest">
          Jackpotfeld
        </p>
      )}

      <p className="text-8xl">
        {zoomCard.points}
      </p>
    </div>
  </div>
)}
      <div className="max-w-7xl mx-auto h-full flex flex-col gap-4">
          {/* Auf dem Board bleibt oben Platz fuer das Logo in der Ecke. */}
          <div
            className={`grid grid-cols-3 items-center gap-4 ${
              room.game_state === "board" ? "min-h-16" : ""
            }`}
          >
        {room.game_state !== "board" &&
        room.game_state !== "lobby" &&
        room.game_state !== "finished" ? (
          <div className="bg-slate-900 rounded-2xl p-3">
            <p className="text-sm text-slate-400">
            Kategorie
            </p>

            <p className="text-2xl font-black">
              {question?.category || "-"}
            </p>
          </div>
        ) : (
          <div />
        )}

          <div className="text-center">
            <h1 className="text-3xl font-black">
            {room.title}
            </h1>

          </div>

          {room.game_state !== "board" &&
          room.game_state !== "lobby" &&
          room.game_state !== "finished" ? (
            <div className="bg-slate-900 rounded-2xl p-3 text-right">
              <p className="text-sm text-slate-400">
               Punkte
              </p>

              <p className="text-3xl font-black text-white">
                {(question && questionValue(question)) || "-"}
              </p>
            </div>
          ) : (
         <div />
          )}
        </div>

        {room.game_state === "lobby" && (
          <div className="gap-4 text-center">
            <div className={`bg-slate-900 rounded-3xl ${teams ? "p-3" : "p-12"}`}>
              
              <p className={`text-3xl text-slate-400 ${teams ? "" : "mt-6"}`}>
                Raumcode
              </p>

              <p className={`font-black tracking-widest ${teams ? "text-6xl" : "text-8xl mt-4"}`}>
                {roomCode}
              </p>

            <div className={`flex justify-center ${teams ? "mt-3" : "mt-10"}`}>
              <div className={`rounded-3xl bg-white ${teams ? "p-3" : "p-6"}`}>
                <QRCode
                value={`${window.location.origin}/join?room=${roomCode}`}
                size={teams ? 180 : 220}
                />
              </div>
            </div>

              <p className={`text-2xl text-slate-400 ${teams ? "mt-2" : "mt-6"}`}>
              QR-Code scannen und Namen eingeben
              </p>
            </div>

            <div className={teams ? "hidden" : "bg-slate-900 rounded-3xl p-4"}>
              <p className="text-3xl font-bold">
                Spieler verbunden: {leaderboard.length}
              </p>
            </div>
          </div>
        )}

        {room.game_state === "board" && (
          <div className="flex flex-1 flex-col gap-2 overflow-hidden">
            <div
              className="grid gap-2"
              style={{
                gridTemplateColumns: `repeat(${Math.max(
                  categories.length,
                  1
                )}, minmax(0, 1fr))`,
              }}
            >
              {categories.map((category: any) => (
                <div
                  key={category}
                  className="h-14 bg-cyan-950 border border-cyan-400/50 rounded-xl p-2 text-center font-bold text-xl flex items-center justify-center overflow-hidden"
                >
                  {category}
                </div>
              ))}
            </div>

            <div
              className="grid flex-1 gap-2 overflow-hidden"
              style={{
              gridTemplateColumns: `repeat(${Math.max(
              categories.length,
              1
              )}, minmax(0, 1fr))`,
              }}
            >
          {categories.map((category: any) => {
            const categoryQuestions = allQuestions
            .filter((q: any) => q.category === category)
            .sort((a: any, b: any) => a.points - b.points);

            return (
            <div
            key={category}
            className="grid grid-rows-5 gap-2"
            >

          {categoryQuestions.map((q: any) => (
            <button
              key={q.id}
              data-question-number={q.question_number}
              onClick={async (event) => {
              if (q.is_played) return;

            const { error } = await selectHostedQuestion(roomCode, q.id);

            if (error) {
              alert(error.message);
              return;
            }

            // Zoom und Ton laufen wie bei der Wahl auf der Host-Seite.
            loadDataRef.current();
          }}

            className={`min-h-0 rounded-xl p-1 text-center text-3xl font-black cursor-pointer transition flex items-center justify-center ${
              q.is_played
                ? "bg-slate-900/70 text-slate-700 border border-slate-700"
                : "bg-cyan-500 text-black hover:scale-105 quiz-button"
            }`}
          >
            {q.is_played ? " " : q.points}
          </button>
        ))}
      </div>
    );
  })}
</div>
          </div>
        )}

        {mediaActive && (
  <div className="flex min-h-0 flex-1 flex-col gap-3 px-10">
    <p className="text-center text-3xl font-black">{question.question}</p>
    {showOptions && <AnswerOptions value={question.answer_options} />}
    <MediaQuestion
      key={question.id}
      kind={isVideoQuestion ? "video" : "audio"}
      src={isVideoQuestion ? question.image_url : question.audio_url}
      imageSrc={isVideoQuestion ? undefined : question.image_url}
      onImageClick={() => setZoomedImage(question.image_url)}
      playing={mediaRunning}
      command={room.media_command}
      volume={volumes.media}
    />
  </div>
)}

        {["question", "buzzing_open", "player_answering"].includes(
          room.game_state
        ) &&
          question &&
          !keepsMedia && (
            <div
              className={`flex min-h-0 flex-1 flex-col gap-3 px-10 ${
                question.image_url ? "" : "justify-center"
              }`}
            >
              <div
                className={`mx-auto w-full max-w-6xl shrink-0 rounded-3xl border-4 border-cyan-400/60 bg-slate-900/90 quiz-panel quiz-glow text-center text-4xl font-black leading-tight shadow-2xl quiz-panel-enter ${
                  question.image_url ? "px-8 py-4" : "px-16 py-12"
                }`}
              >
                <div>{question.question}</div>
                {showOptions && (
                  <AnswerOptions value={question.answer_options} />
                )}
              </div>

              {/* Das Bild bekommt den ganzen restlichen Platz. */}
              {question.image_url && (
                <div className="relative min-h-0 flex-1">
                  <img
                    src={question.image_url}
                    alt="Quizbild"
                    onClick={() => setZoomedImage(question.image_url)}
                    className="absolute inset-0 h-full w-full cursor-zoom-in object-contain"
                  />
                </div>
              )}
            </div>
          )}

{room.game_state === "solution" && question && (
  <div className="flex min-h-0 flex-1 flex-col justify-center gap-3 px-10">
    <div className="mx-auto w-full max-w-6xl shrink-0 rounded-3xl border-4 border-cyan-400/60 bg-slate-900/90 quiz-panel quiz-glow px-8 py-4 text-center shadow-2xl quiz-panel-enter">
      <div className="text-2xl font-bold leading-tight">{question.question}</div>
      <div className="mt-2 text-4xl font-black text-green-400">
        {question.solution}
      </div>
    </div>

    {/* Loesungsbild gross, sonst noch einmal das Fragebild. */}
    {(question.solution_image_url ||
      (question.image_url && !isVideoQuestion)) && (
      <div className="relative min-h-0 flex-1">
        <img
          src={question.solution_image_url || question.image_url}
          alt={question.solution_image_url ? "Lösungsbild" : "Quizbild"}
          onClick={() =>
            setZoomedImage(question.solution_image_url || question.image_url)
          }
          className="absolute inset-0 h-full w-full cursor-zoom-in object-contain"
        />
      </div>
    )}
  </div>
)}

        {room.game_state === "finished" && (
          <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-8 py-2 text-center">

            <div className="pointer-events-none absolute inset-0">
              <div className="absolute left-0 top-0 h-full w-1/3 bg-cyan-500/20 blur-3xl" />
              <div className="absolute right-0 top-0 h-full w-1/3 bg-purple-500/20 blur-3xl" />
              <div className="absolute left-1/3 top-1/4 h-1/2 w-1/3 bg-cyan-300/10 blur-3xl" />
            </div>

            <div className="pointer-events-none absolute inset-0 opacity-50">
              {Array.from({ length: 36 }).map((_, index) => (
                <div
                  key={index}
                  className={`absolute h-3 w-3 rotate-45 ${
                    index % 2 === 0
                      ? "bg-cyan-400"
                      : "bg-purple-400"
                  }`}
                  style={{
                    left: `${Math.random() * 100}%`,
                    top: `${Math.random() * 100}%`,
                  }}
                />
              ))}
            </div>

            <div className="relative z-10 mb-1 text-6xl drop-shadow-[0_0_18px_rgba(34,211,238,0.75)]">
              🏆
            </div>

            <h2 className="relative z-10 mb-5 text-6xl font-black uppercase tracking-wider text-cyan-300">
              Winner
            </h2>

            {teams && (
              <div className="relative z-10 w-full max-w-6xl">
                <TeamBoards players={leaderboard} ranked />
              </div>
            )}

            <div className={teams ? "hidden" : "relative z-10 flex w-full max-w-5xl items-end justify-center gap-4"}>

              {leaderboard[1] && (
                <div className="quiz-panel flex h-60 flex-1 flex-col items-center justify-center rounded-3xl border-4 border-purple-400/60 p-4 shadow-2xl">
                  <p className="text-4xl">🥈</p>
                  <p className="mt-2 text-5xl font-black text-purple-300">2</p>
                  <p className="mt-2 text-2xl font-black text-white">
                    {leaderboard[1].score} Punkte
                  </p>
                  <p className="mt-2 text-2xl font-bold text-slate-200">
                    {leaderboard[1].player_name}
                  </p>
                </div>
              )}

              {leaderboard[0] && (
                <div className="quiz-panel quiz-glow flex h-72 flex-[1.15] flex-col items-center justify-center rounded-3xl border-4 border-cyan-300 p-5 shadow-2xl">
                  <p className="text-5xl">👑</p>
                  <p className="mt-2 text-6xl font-black text-cyan-300">1</p>
                  <p className="mt-2 text-3xl font-black text-cyan-300">
                    {leaderboard[0].score} Punkte
                  </p>
                  <p className="mt-3 text-3xl font-black text-white">
                    {leaderboard[0].player_name}
                  </p>
                </div>
              )}

              {leaderboard[2] && (
                <div className="quiz-panel flex h-56 flex-1 flex-col items-center justify-center rounded-3xl border-4 border-cyan-400/40 p-4 shadow-2xl">
                  <p className="text-4xl">🥉</p>
                  <p className="mt-2 text-5xl font-black text-cyan-200">3</p>
                  <p className="mt-2 text-2xl font-black text-white">
                    {leaderboard[2].score} Punkte
                  </p>
                  <p className="mt-2 text-2xl font-bold text-slate-200">
                    {leaderboard[2].player_name}
                  </p>
                </div>
              )}

            </div>
          </div>
        )}

        <div className="quiz-panel rounded-3xl p-3">

{room.game_state !== "finished" && teams && (
  <TeamBoards
    players={leaderboard}
    activePlayer={room.active_player}
    turnPlayer={room.turn_player}
    buzzed={buzzedNames}
  />
)}
{room.game_state !== "finished" && !teams && (
  <div
  className="mt-auto grid gap-3"
  style={{
    gridTemplateColumns: `repeat(${Math.max(
      leaderboard.length,
      1
    )}, minmax(0, 1fr))`,
  }}

>
  {leaderboard.map((player: any, index) => {
    
    return (
      <div
        key={player.id || index}
        className={`h-20 rounded-xl border px-3 py-2 text-center transition-all ${
          // Wer antwortet ist gelb, wer am Zug ist blau.
          room?.active_player === player.player_name
            ? "bg-yellow-400 text-black border-white quiz-glow"
            : room?.turn_player === player.player_name
              ? "bg-cyan-500 text-black border-cyan-300 quiz-glow"
              : "bg-slate-900/90 border-cyan-400/20 text-white"
        }`}
      >
        <p className="truncate text-base font-black">
          {player.player_name}
        </p>

        <p className="text-2xl font-black">
          {player.score}
        </p>
      </div>
    );
  })}
</div>
)}
</div>
      </div>
      {zoomedImage && (
        <div
          onClick={() => setZoomedImage(null)}
          className="fixed inset-0 z-[999] flex items-center justify-center bg-black/90 p-8"
        >
          <img
            src={zoomedImage}
            alt="Zoom"
            className="max-h-full max-w-full object-contain"
          />
        </div>
      )}
    </main>
  );
}
