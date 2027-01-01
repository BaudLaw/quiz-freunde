// Regeln von "Bluff Quiz" als reine Funktionen (ohne Datenbank).
import type { BluffAnswer, BluffData, BluffPhase, BluffVote } from "./types";

export const TRUTH_POINTS = 100;
export const BLUFF_POINTS = 50;
export const MAX_ANSWER_LENGTH = 80;
export const MAX_PLAYERS = 12;
export const MIN_PLAYERS = 2;

export const activePlayers = (data: BluffData) => data.players.filter((p) => !p.removed);

export const roundAnswers = (data: BluffData) =>
  data.answers
    .filter((answer) => answer.round === data.game.round)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

export const roundVotes = (data: BluffData) =>
  data.votes.filter((vote) => vote.round === data.game.round);

// Punkte werden nie hochgezaehlt, sondern immer aus den aufgeloesten Antworten
// berechnet. So kann nichts doppelt gutgeschrieben werden.
export function scores(answers: BluffAnswer[], votes: BluffVote[]) {
  const result = new Map<string, number>();
  const add = (id: string, points: number) => result.set(id, (result.get(id) ?? 0) + points);

  for (const answer of answers) {
    if (!answer.revealed_at) continue;
    for (const vote of votes) {
      if (vote.answer_id !== answer.id) continue;
      if (answer.player_id === null) add(vote.player_id, TRUTH_POINTS);
      else if (answer.player_id !== vote.player_id) add(answer.player_id, BLUFF_POINTS);
    }
  }

  return result;
}

export const everyoneAnswered = (data: BluffData) => {
  const answered = new Set(roundAnswers(data).map((a) => a.player_id));
  const players = activePlayers(data);
  return players.length >= MIN_PLAYERS && players.every((p) => answered.has(p.id));
};

export const everyoneVoted = (data: BluffData) => {
  const voted = new Set(roundVotes(data).map((v) => v.player_id));
  const players = activePlayers(data);
  return players.length > 0 && players.every((p) => voted.has(p.id));
};

// Die richtige Antwort und alle Bluffs mit Stimmen muessen aufgeloest sein.
export function roundDone(data: BluffData) {
  const chosen = new Set(roundVotes(data).map((v) => v.answer_id));
  return roundAnswers(data).every(
    (answer) => answer.revealed_at || (answer.player_id !== null && !chosen.has(answer.id))
  );
}

export const REVEAL_PHASES: BluffPhase[] = ["votes_reveal", "answer_reveal", "round_complete"];
export const VOTE_PHASES: BluffPhase[] = ["voting", ...REVEAL_PHASES];

export function ranking<T extends { score: number }>(players: T[]) {
  return [...players]
    .sort((a, b) => b.score - a.score)
    .map((player) => ({
      ...player,
      place: players.filter((other) => other.score > player.score).length + 1,
    }));
}
