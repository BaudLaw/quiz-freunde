"use client";

import {
  use,
  useEffect,
  useRef,
  useState,
} from "react";
import { selectHostedQuestion } from "@/lib/hostAdmin";
import { getGameRoomData } from "@/lib/gameRoom";
import AnswerOptions from "@/components/AnswerOptions";
import MediaQuestion from "@/components/MediaQuestion";
import TeamBoards from "@/components/TeamBoards";
import { hasTeams, teamOf } from "@/lib/teams";
import { isVideoUrl, runMediaCommand } from "@/lib/media";
import QRCode from "react-qr-code";


export default function DisplayPage({
  params,
}: {
  params: Promise<{ roomcode: string }>;
}) {
  const { roomcode } = use(params);
  const roomCode = roomcode;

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
  const timerAudioRef = useRef<HTMLAudioElement | null>(null);
  const isVideoQuestion = isVideoUrl(question?.image_url);
  // Diese Medien laufen ueber Buzzern und Antworten hinweg weiter.
  const keepsMedia = isVideoQuestion || !!question?.audio_url;
  const mediaRunning =
    keepsMedia &&
    (room?.game_state === "question" || room?.game_state === "buzzing_open");
  const boardSelectSound =
  useRef<HTMLAudioElement | null>(null);
  const winnerSoundRef =
  useRef<HTMLAudioElement | null>(null);

  const applauseSoundRef =
  useRef<HTMLAudioElement | null>(null);
  const timerEndPlayedRef = useRef(false);
  const questionLoopRef =
  useRef<HTMLAudioElement | null>(null);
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

  const audio = new Audio(
    "/sounds/correct.mp3"
  );

  audio.play().catch(() => {});
}

if (roomData.feedback === "wrong") {
  setFlash("red");

  const audio = new Audio(
    "/sounds/wrong.mp3"
  );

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
  const audio = new Audio("/sounds/buzz.mp3");

  audio.play().catch(() => {});

}

lastBuzzCountRef.current = buzzCount;

    }

    loadData();

    const interval = setInterval(loadData, mediaRunning ? 300 : 1000);

    return () => clearInterval(interval);
  }, [roomCode, mediaRunning]);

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
      timerAudioRef.current = new Audio("/sounds/timer.mp3");
      timerAudioRef.current.loop = true;
      timerAudioRef.current.volume = 0.4;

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

useEffect(() => {
  boardSelectSound.current =
    new Audio("/sounds/board_select.mp3");

  winnerSoundRef.current =
    new Audio("/sounds/winner_fanfare.mp3");

  applauseSoundRef.current =
    new Audio("/sounds/applause.mp3");

  questionLoopRef.current =
    new Audio("/sounds/question_loop.mp3");

  winnerSoundRef.current.volume = 0.8;
  applauseSoundRef.current.volume = 0.45;

  questionLoopRef.current.loop = true;
  questionLoopRef.current.volume = 0.25;
}, []);

useEffect(() => {
  const hasAudioQuestion =
    !!question?.audio_url || isVideoUrl(question?.image_url);

  const shouldPlay =
    !hasAudioQuestion &&
    (
      room?.game_state === "question" ||
      room?.game_state === "buzzing_open" ||
      room?.game_state === "player_answering"
    );
  if (shouldPlay) {
    questionLoopRef.current
      ?.play()
      .catch(() => {});
  } else {
    if (questionLoopRef.current) {
      questionLoopRef.current.pause();
      questionLoopRef.current.currentTime = 0;
    }
  }
}, [
  room?.game_state,
  question?.audio_url,
  question?.image_url,
]);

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

    const audio = new Audio(
      "/sounds/timer_end.mp3"
    );

    audio.volume = 0.8;
    audio.play().catch(() => {});
  }
}, [timeLeft, room]);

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

    solutionAudioRef.current = new Audio(
      question.solution_audio_url
    );

    solutionAudioRef.current.volume = 0.9;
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
      runMediaCommand(solutionAudioRef.current, command);
    }
  }, [room]);

  const teams = hasTeams(leaderboard);
  const activeTeam = teamOf(leaderboard, room?.active_player);
  const showOptions = room?.options_question === room?.current_question;
  const mediaActive =
    keepsMedia &&
    ["question", "buzzing_open", "player_answering"].includes(room?.game_state);

  if (!room) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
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
    <main className="h-screen overflow-hidden bg-[#020617] text-white p-4">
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
        <div className="pointer-events-none fixed right-8 top-3 z-50 flex h-20 w-20 items-center justify-center">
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
    className="quiz-card-zoom fixed z-40 flex items-center justify-center bg-cyan-500 quiz-glow text-black shadow-2xl"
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

      <p className="text-8xl">
        {zoomCard.points}
      </p>
    </div>
  </div>
)}
      <div className="max-w-7xl mx-auto h-full flex flex-col gap-4">
          <div className="grid grid-cols-3 items-center gap-4">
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

          {room.turn_player &&
            room.game_state !== "finished" &&
            room.game_state !== "lobby" && (
              <p className="text-xl text-white font-bold">
                Am Zug: {room.turn_player}
                {teamOf(leaderboard, room.turn_player) &&
                  ` (Team ${teamOf(leaderboard, room.turn_player)?.name})`}
              </p>
          )}
          </div>

          {room.game_state !== "board" &&
          room.game_state !== "lobby" &&
          room.game_state !== "finished" ? (
            <div className="bg-slate-900 rounded-2xl p-3 text-right">
              <p className="text-sm text-slate-400">
               Punkte
              </p>

              <p className="text-3xl font-black text-white">
                {question?.points || "-"}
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
              onClick={async (event) => {
              if (q.is_played) return;

            const rect = event.currentTarget.getBoundingClientRect();

            if (boardSelectSound.current) {
              boardSelectSound.current.currentTime = 0;
              boardSelectSound.current.play().catch(() => {});
            } 

            setZoomCard({
              category: q.category,
              points: q.points,
              rect,
          });

              setTimeout(async () => {
              const { error } = await selectHostedQuestion(roomCode, q.id);

              if (error) {
                alert(error.message);
                setZoomCard(null);
                return;
              }

              setTimeout(() => {
                setZoomCard(null);
              },1000);

              }, 1150);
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
    {room.game_state !== "question" && (
      <div
        className={`mx-auto w-full max-w-5xl rounded-3xl px-8 py-3 text-center text-4xl font-black ${
          room.active_player
            ? activeTeam?.solid || "bg-yellow-500 text-black"
            : "bg-red-600"
        }`}
      >
        {room.active_player || "BUZZER FREI"}
      </div>
    )}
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
    />
  </div>
)}

        {room.game_state === "question" && question && !keepsMedia && (
  <div className="flex flex-1 flex-col justify-center px-10">
    <div className="mx-auto flex min-h-[180px] w-full max-w-6xl flex-col justify-center rounded-3xl border-4 border-cyan-400/60 bg-slate-900/90 quiz-panel quiz-glow px-16 py-12 text-center text-4xl font-black leading-tight shadow-2xl quiz-panel-enter">
      <div>{question.question}</div>
      {showOptions && <AnswerOptions value={question.answer_options} />}

      {question.image_url && (
        <div className="mt-8 flex justify-center">
          <img
            src={question.image_url}
            alt="Quizbild"
            onClick={() =>
              setZoomedImage(question.image_url)
            }
            className="cursor-zoom-in max-h-[180px] rounded-3xl border-4 border-slate-700 shadow-2xl"
          />
        </div>
      )}
    </div>
  </div>
)}

{room.game_state === "buzzing_open" && question && !keepsMedia && (
  <div className="flex flex-1 flex-col justify-center gap-8 px-10">
    <div className="mx-auto w-full max-w-5xl rounded-3xl bg-red-600 px-8 py-5 text-center text-5xl font-black shadow-2xl quiz-panel-enter">
      BUZZER FREI
    </div>

    <div className="mx-auto flex min-h-[180px] w-full max-w-6xl flex-col justify-center rounded-3xl border-4 border-cyan-400/60 bg-slate-900/90 quiz-panel quiz-glow px-14 py-10 text-center text-4xl font-black leading-tight shadow-2xl quiz-panel-enter">
      <div>{question.question}</div>
      {showOptions && <AnswerOptions value={question.answer_options} />}

      {question.image_url && (
        <div className="mt-8 flex justify-center">
          <img
            src={question.image_url}
            alt="Quizbild"
            onClick={() =>
              setZoomedImage(question.image_url)
            }
            className="cursor-zoom-in max-h-[180px] rounded-3xl border-4 border-slate-700 shadow-2xl"
          />
        </div>
      )}
    </div>
  </div>
)}

{room.game_state === "player_answering" && question && !keepsMedia && (
  <div className="flex flex-1 flex-col justify-center gap-8 px-10">
    <div
      className={`mx-auto w-full max-w-5xl rounded-3xl px-8 py-5 text-center text-5xl font-black shadow-2xl quiz-panel-enter ${
        activeTeam?.solid || "bg-yellow-500 text-black"
      }`}
    >
      {room.active_player}
    </div>

    <div className="mx-auto flex min-h-[180px] w-full max-w-6xl flex-col justify-center rounded-3xl border-4 border-cyan-400/60 bg-slate-900/90 quiz-panel quiz-glow px-14 py-10 text-center text-4xl font-black leading-tight shadow-2xl quiz-panel-enter">
      <div>{question.question}</div>
      {showOptions && <AnswerOptions value={question.answer_options} />}

      {question.image_url && (
        <div className="mt-8 flex justify-center">
          <img
            src={question.image_url}
            alt="Quizbild"
            onClick={() =>
              setZoomedImage(question.image_url)
            }
            className="cursor-zoom-in max-h-[180px] rounded-3xl border-4 border-slate-700 shadow-2xl"
          />
        </div>
      )}
    </div>
  </div>
)}

{room.game_state === "solution" && question && (
  <div className="flex flex-1 flex-col justify-center gap-4 px-10">
    {/* Bei Videofragen braucht das Loesungsbild den Platz der Frage. */}
    {!isVideoQuestion && (
    <div className="mx-auto flex min-h-[180px] w-full max-w-6xl flex-col justify-center rounded-3xl border-4 border-cyan-400/60 bg-slate-900/90 quiz-panel quiz-glow px-14 py-8 text-center text-5xl font-black leading-tight shadow-2xl quiz-panel-enter">
      <div>{question.question}</div>

      {question.image_url && !isVideoQuestion && (
        <div className="mt-6 flex justify-center">
          <img
            src={question.image_url}
            alt="Quizbild"
            onClick={() =>
              setZoomedImage(question.image_url)
            }
            className="cursor-zoom-in max-h-[80px] rounded-3xl border-4 border-slate-700 shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
    )}

    <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-4 rounded-3xl border-4 border-cyan-400/60 bg-slate-900/90 quiz-panel quiz-glow px-12 py-6 text-center shadow-2xl quiz-panel-enter">

      <div className="text-3xl font-black text-green-400">
        {question.solution}
      </div>

      {question.solution_image_url && (
        <img
          src={question.solution_image_url}
          alt="Lösungsbild"
          onClick={() =>
            setZoomedImage(
              question.solution_image_url
            )
          }
          className={`cursor-zoom-in rounded-2xl border-4 border-slate-700 shadow-2xl object-contain ${
            isVideoQuestion ? "max-h-[38vh]" : "max-h-[80px]"
          }`}
        />
      )}
    </div>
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
          room?.turn_player ===
          player.player_name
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
