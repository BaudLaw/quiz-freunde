// Was Display, Handy und Host jeweils sehen duerfen. Alles, was noch geheim
// ist (richtige Antwort, Urheber, Stimmen), wird hier gar nicht erst gesendet.
import {
  activePlayers,
  everyoneAnswered,
  everyoneVoted,
  REVEAL_PHASES,
  roundAnswers,
  roundDone,
  roundVotes,
  scores,
  VOTE_PHASES,
} from "./engine";
import type { BluffData } from "./types";

export type Audience = { kind: "display" } | { kind: "host" } | { kind: "player"; id: string };

export type AnswerView = {
  id: string;
  text: string;
  own?: boolean;
  // Namen der Waehlenden, sobald freigegeben (Host: sofort).
  voters?: string[];
  revealed?: boolean;
  truth?: boolean;
  author?: string;
  // Punkte, die diese Aufloesung gebracht hat (je Person bzw. fuer den Urheber).
  points?: number;
};

export type BluffView = ReturnType<typeof buildView>;

export function buildView(data: BluffData, audience: Audience) {
  const { game } = data;
  const host = audience.kind === "host";
  const phase = game.phase;
  const inRound = phase !== "lobby" && phase !== "game_finished";
  const question = inRound ? game.questions[game.round] : null;
  const answers = roundAnswers(data);
  const votes = roundVotes(data);
  const total = scores(data.answers, data.votes);
  const answered = new Set(answers.map((a) => a.player_id));
  const voted = new Set(votes.map((v) => v.player_id));
  const name = (id: string) => data.players.find((p) => p.id === id)?.name ?? "?";
  const me = audience.kind === "player" ? audience.id : null;

  const showList = host ? inRound : VOTE_PHASES.includes(phase) && audience.kind === "display";
  const playerList = audience.kind === "player" && phase === "voting";

  const list: AnswerView[] =
    showList || playerList
      ? answers.map((answer) => {
          const view: AnswerView = { id: answer.id, text: answer.text };
          if (me) {
            view.own = answer.player_id === me;
            return view;
          }

          const voters = votes.filter((v) => v.answer_id === answer.id).map((v) => name(v.player_id));
          const revealed = Boolean(answer.revealed_at);
          if (host || REVEAL_PHASES.includes(phase)) view.voters = voters;
          view.revealed = revealed;

          if (host || revealed) {
            view.truth = answer.player_id === null;
            if (answer.player_id) view.author = name(answer.player_id);
            view.points = answer.player_id === null ? 100 : voters.length * 50;
          }
          return view;
        })
      : [];

  const truthShown = answers.some((a) => a.player_id === null && a.revealed_at);
  const active = activePlayers(data);

  return {
    code: game.code,
    version: game.version,
    serverNow: Date.now(),
    phase,
    round: game.round,
    total: game.questions.length,
    timerEnd: game.settings.timerEnd ?? 0,
    timerLeft: game.settings.timerLeft ?? 0,
    mediaPlaying: Boolean(game.settings.mediaPlaying),
    mediaRestart: game.settings.mediaRestart ?? 0,
    question: question
      ? {
          text: question.question,
          category: question.category,
          mediaUrl: question.mediaUrl,
          // Nur fuer den Host oder nach der Aufloesung der richtigen Antwort.
          answer: host ? question.answer : undefined,
          explanation: host || truthShown ? question.explanation : undefined,
          source: host || truthShown ? question.source : undefined,
        }
      : null,
    answers: list,
    players: (host ? data.players : active).map((player) => ({
      id: player.id,
      name: player.name,
      score: total.get(player.id) ?? 0,
      removed: player.removed,
      answered: host ? answered.has(player.id) : undefined,
      voted: host ? voted.has(player.id) : undefined,
    })),
    // Nur Anzahlen: fuer Fortschritt und Toene am Display.
    answeredCount: active.filter((p) => answered.has(p.id)).length,
    votedCount: active.filter((p) => voted.has(p.id)).length,
    canStartVoting: host ? phase === "answer_input" && everyoneAnswered(data) : undefined,
    canShowVotes: host ? phase === "voting" && everyoneVoted(data) : undefined,
    roundDone: host ? REVEAL_PHASES.includes(phase) && phase !== "votes_reveal" && roundDone(data) : undefined,
    me: me
      ? {
          id: me,
          name: name(me),
          score: total.get(me) ?? 0,
          removed: data.players.find((p) => p.id === me)?.removed ?? false,
          answered: answered.has(me),
          voted: voted.has(me),
        }
      : undefined,
  };
}
