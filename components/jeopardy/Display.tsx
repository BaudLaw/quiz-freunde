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
      <main data-accent="jeopardy" className="bq matte min-h-screen text-white flex items-center justify-center">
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
    <main data-accent="jeopardy" className="bq matte h-screen overflow-hidden text-white p-[2.4vh]">
      {musicBlocked && (
        <button
          type="button"
          className="fixed bottom-4 left-1/2 z-[1000] -translate-x-1/2 rounded-md border border-cyan-400 bg-slate-900 px-8 py-4 text-2xl font-bold text-white"
        >
          🔊 Ton einschalten
        </button>
      )}
      {timeLeft > 0 && (
        <div className="f-num fixed right-[2.4vh] top-[13vh] z-50 flex h-[13vh] w-[13vh] items-center justify-center rounded-full border-2 border-cyan-400 bg-slate-950 text-[6vh] text-cyan-300">
          {timeLeft}
        </div>
      )}
      {zoomCard && (
  <div
    className={`quiz-card-zoom fixed z-40 flex items-center justify-center shadow-2xl ${
      zoomCard.jackpot ? "jackpot-card text-black" : "border-2 border-cyan-400 bg-slate-900"
    }`}
    style={{
      left: zoomCard.rect.left,
      top: zoomCard.rect.top,
      width: zoomCard.rect.width,
      height: zoomCard.rect.height,
    }}
  >
    <div className="text-center font-black">
      <p className="f-title text-6xl">
        {zoomCard.category}
      </p>

      {zoomCard.jackpot && (
        <p className="my-4 text-6xl uppercase tracking-widest">
          Jackpotfeld
        </p>
      )}

      <p className={`f-num text-9xl ${zoomCard.jackpot ? "" : "text-cyan-300"}`}>
        {zoomCard.points}
      </p>
    </div>
  </div>
)}
      <div className="mx-auto flex h-full w-full max-w-[177vh] flex-col gap-[1.8vh]">
        <header
          className={`flex shrink-0 items-end justify-between gap-6 ${
            room.game_state === "lobby" ? "border-b border-slate-700 pb-[2vh]" : ""
          }`}
        >
          <div className="min-w-0">
            {room.game_state === "lobby" && <span aria-hidden className="mb-2 block h-1 w-10 bg-cyan-400" />}
            <p className="f-kicker">
              Jeopardy
              {room.game_state === "board" && " / Board"}
              {!["lobby", "board", "finished"].includes(room.game_state) && ` / ${question?.category || "-"}`}
            </p>
            <h1 className={`f-title truncate ${room.game_state === "lobby" ? "text-[9vh]" : "text-[5.5vh]"}`}>
              {room.title}
            </h1>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1 self-start">
            <p className="text-[1.8vh] font-black uppercase tracking-wide">Baudiful Quizz</p>
            {!["lobby", "board", "finished"].includes(room.game_state) && (
              <p className="f-num text-[5vh] leading-none text-cyan-300">
                <span className="mr-3 text-[1.6vh] uppercase tracking-widest text-slate-400">Punkte</span>
                {(question && questionValue(question)) || "-"}
              </p>
            )}
          </div>
        </header>

        {room.game_state === "lobby" && (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="grid min-h-0 flex-1 grid-cols-2 items-stretch py-[2vh]">
              <section className="flex flex-col justify-center gap-[3vh] border-r border-slate-700 pr-[4vw]">
                <p className="text-[1.8vh] font-semibold uppercase tracking-[0.25em] text-slate-400">Spiel beitreten</p>
                <div className="flex flex-wrap items-center gap-[2.5vw]">
                  <div className="rounded-[4px] bg-[#f5f3ef] p-[1.8vh]">
                    <QRCode
                      value={`${window.location.origin}/join?room=${roomCode}`}
                      size={256}
                      bgColor="#f5f3ef"
                      fgColor="#101010"
                      style={{ height: "34vh", width: "34vh" }}
                    />
                  </div>
                  <div>
                    <p className="text-[2vh] uppercase tracking-widest text-slate-400">Raumcode</p>
                    <p className="f-num text-[9vh] leading-tight tracking-[0.08em]">{roomCode}</p>
                    <p className="mt-[1vh] max-w-[16em] text-[2vh] text-slate-400">
                      QR-Code scannen und Namen eingeben.
                    </p>
                  </div>
                </div>
              </section>

              <section className="flex min-h-0 flex-col justify-center gap-[1.5vh] pl-[4vw]">
                <p className="text-[1.8vh] font-semibold uppercase tracking-[0.25em] text-slate-400">Angemeldete Spieler</p>
                {teams ? (
                  <TeamBoards players={leaderboard} />
                ) : (
                  <ul className={`grid content-start gap-[1.2vh] ${leaderboard.length > 7 ? "grid-cols-2" : ""}`}>
                    {leaderboard.map((player: any) => (
                      <li
                        key={player.id || player.player_name}
                        className="flex items-center gap-4 rounded-[4px] bg-slate-800 px-5 py-[1.4vh]"
                      >
                        <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-cyan-400" />
                        <span className="min-w-0 flex-1 truncate text-[2.6vh] font-semibold">{player.player_name}</span>
                        <span className="text-[1.4vh] uppercase tracking-widest text-slate-400">Dabei</span>
                      </li>
                    ))}
                    {leaderboard.length === 0 && (
                      <li className="text-[2.2vh] text-slate-400">Noch niemand dabei.</li>
                    )}
                  </ul>
                )}
              </section>
            </div>
            <p className="border-t border-slate-700 pt-[2vh] text-center text-[2vh] uppercase tracking-widest text-slate-400">
              {leaderboard.length} Spieler · Warten auf Spielstart
            </p>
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
                  className="flex h-[7vh] items-center justify-center overflow-hidden rounded-[4px] border-b-2 border-cyan-400 bg-slate-800 px-2 text-center text-[2.1vh] font-semibold leading-tight"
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

            className={`f-num flex min-h-0 items-center justify-center rounded-[4px] border p-1 text-center text-[5vh] transition-colors ${
              q.is_played
                ? "border-slate-800 bg-transparent"
                : "cursor-pointer border-slate-700 bg-slate-900 text-cyan-300 hover:border-cyan-400"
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
    <p className="text-center text-[3.8vh] font-bold">{question.question}</p>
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
                className={`quiz-panel quiz-panel-enter mx-auto w-full max-w-6xl shrink-0 rounded-md text-center text-[4.4vh] font-bold leading-tight ${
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
    <div className="quiz-panel quiz-panel-enter mx-auto w-full max-w-6xl shrink-0 rounded-md px-8 py-4 text-center">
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
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[4vh] px-8 text-center">
            <h2 className="f-title text-[10vh] text-cyan-300">Winner</h2>

            {teams && (
              <div className="w-full max-w-6xl">
                <TeamBoards players={leaderboard} ranked />
              </div>
            )}

            <div className={teams ? "hidden" : "flex w-full max-w-5xl items-end justify-center gap-[1.5vw]"}>
              {[1, 0, 2].map((index) => {
                const player = leaderboard[index];
                if (!player) return null;

                return (
                  <div
                    key={index}
                    className={`flex flex-1 flex-col items-center justify-center gap-[1.5vh] rounded-md border bg-slate-900 p-4 ${
                      index === 0
                        ? "h-[38vh] flex-[1.15] border-cyan-400"
                        : index === 1
                          ? "h-[31vh] border-slate-700"
                          : "h-[27vh] border-slate-700"
                    }`}
                  >
                    <p className={`f-num text-[7vh] leading-none ${index === 0 ? "text-cyan-300" : "text-slate-400"}`}>
                      {index + 1}
                    </p>
                    <p className="max-w-full truncate text-[3.2vh] font-semibold">{player.player_name}</p>
                    <p className="f-num text-[3.6vh]">{player.score} Punkte</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {room.game_state !== "finished" && room.game_state !== "lobby" && (
          <div className="shrink-0">
            {teams ? (
              <TeamBoards
                players={leaderboard}
                activePlayer={room.active_player}
                turnPlayer={room.turn_player}
                buzzed={buzzedNames}
              />
            ) : (
              <div
                className="grid gap-[0.8vw]"
                style={{ gridTemplateColumns: `repeat(${Math.max(leaderboard.length, 1)}, minmax(0, 1fr))` }}
              >
                {leaderboard.map((player: any, index) => {
                  // Wer antwortet ist gelb markiert, wer am Zug ist in der Modusfarbe.
                  const answering = room?.active_player === player.player_name;
                  const turn = room?.turn_player === player.player_name;

                  return (
                    <div
                      key={player.id || index}
                      data-state={answering ? "answering" : turn ? "turn" : ""}
                      className={`rounded-[4px] border border-l-4 bg-slate-900 px-3 py-[1vh] ${
                        answering
                          ? "border-yellow-400 bg-yellow-400/15"
                          : turn
                            ? "border-cyan-400"
                            : "border-slate-700"
                      }`}
                    >
                      <p className="flex items-center justify-between gap-2 text-[1.8vh] font-medium text-slate-200">
                        <span className="truncate">{player.player_name}</span>
                        {(answering || turn) && (
                          <span className={`shrink-0 text-[1.2vh] uppercase tracking-widest ${answering ? "text-yellow-400" : "text-cyan-300"}`}>
                            {answering ? "Antwortet" : "Am Zug"}
                          </span>
                        )}
                      </p>
                      <p className="f-num text-[3.4vh] leading-tight">{player.score}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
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
