// Was Host, Handy und Display sehen duerfen. Loesung, fremde Schaetzungen und
// kommende Hinweise verlassen den Server nur fuer den Host.
import {
  blindsFor,
  buildPots,
  isLastHand,
  legalActions,
  missingGuesses,
  potTotal,
  ranking,
  revealOrder,
  type Legal,
} from "./engine";
import { distance, unscale } from "./numbers";
import type { CasinoState, Payout, Phase, Pot } from "./types";

export type Viewer = { kind: "display" } | { kind: "host" } | { kind: "player"; id: string };

export type SeatView = {
  id: string;
  name: string;
  chips: number;
  out: boolean;
  inHand: boolean;
  folded: boolean;
  bet: number;
  committed: number;
  last: string;
  guessed: boolean;
  guess: string | null;
  error: string | null;
};

export type CasinoView = {
  code: string;
  version: number;
  serverNow: number;
  phase: Phase;
  paused: boolean;
  timerEnd: number;
  index: number;
  total: number;
  startChips: number;
  small: number;
  big: number;
  players: SeatView[];
  ranking: { id: string; name: string; place: number; score: number }[];
  dealer: string;
  sb: string;
  bb: string;
  actor: string;
  turn: number;
  round: number;
  pot: number;
  pots: Pot[];
  currentBet: number;
  question: string;
  unit: string;
  category: string;
  imageUrl: string;
  hints: string[];
  answer: string | null;
  payout: Payout | null;
  lastHand: boolean;
  events: CasinoState["events"];
  stamp: string;
  me?: { id: string; name: string; guess: string | null; legal: Legal | null };
  host?: {
    answer: string;
    hints: string[];
    source: string;
    guesses: Record<string, string>;
    missing: string[];
    legal: Legal | null;
    nextReveal: string;
    timerSeconds: number;
  };
};

// Aendert sich mit jedem Schritt, den der Host ausloest.
export const stamp = (state: CasinoState) =>
  [
    state.phase,
    state.index,
    state.hand?.turn ?? 0,
    state.hand?.round ?? 0,
    state.hand?.hints ?? 0,
    state.hand?.revealed.length ?? 0,
    state.paused ? 1 : 0,
  ].join(":");

export function buildView(code: string, version: number, state: CasinoState, viewer: Viewer): CasinoView {
  const hand = state.hand;
  const question = state.phase === "lobby" || !hand ? null : state.questions[state.index];
  const solved = Boolean(hand?.solution);
  const roundDone = Boolean(hand && (state.phase !== "betting" || !hand.actor));
  const allIn = Boolean(hand && state.players.some((p) => (hand.committed[p.id] || 0) > 0 && p.chips === 0));
  const paidOut = state.phase === "hand_complete" || state.phase === "finished";
  const total = hand && !paidOut ? potTotal(hand) : 0;

  const players: SeatView[] = state.players.map((player) => {
    const inHand = hand?.committed[player.id] !== undefined;
    const open = Boolean(hand && solved && hand.revealed.includes(player.id));
    const shown = hand?.revealed.includes(player.id) ? hand.guesses[player.id] : undefined;
    return {
      id: player.id,
      name: player.name,
      chips: player.chips,
      out: player.out,
      inHand,
      folded: Boolean(hand?.folded.includes(player.id)),
      bet: paidOut ? 0 : hand?.street[player.id] || 0,
      committed: paidOut ? 0 : hand?.committed[player.id] || 0,
      last: hand?.last[player.id] || "",
      guessed: hand?.guesses[player.id] !== undefined,
      guess: shown ?? null,
      error: open && question && shown !== undefined ? unscale(distance(shown, question.answer)) : null,
    };
  });

  const view: CasinoView = {
    code,
    version,
    serverNow: Date.now(),
    phase: state.phase,
    paused: state.paused,
    timerEnd: state.timerEnd,
    index: state.index,
    total: state.questions.length,
    startChips: state.settings.startChips,
    ...blindsFor(state.settings, state.index),
    players,
    ranking: ranking(state.players).map((p) => ({ id: p.id, name: p.name, place: p.place, score: p.chips })),
    dealer: hand?.dealer || "",
    sb: hand?.sb || "",
    bb: hand?.bb || "",
    actor: state.phase === "betting" ? hand!.actor : "",
    turn: hand?.turn || 0,
    round: hand?.round || 0,
    pot: total,
    // Side Pots erst zeigen, wenn alle gleichgezogen haben.
    pots: hand && total && allIn && roundDone ? buildPots(hand.committed, hand.folded).pots : [],
    currentBet: hand?.currentBet || 0,
    question: question?.question || "",
    unit: question?.unit || "",
    category: question?.category || "",
    imageUrl: question?.imageUrl || "",
    hints: question ? [question.hint1, question.hint2].slice(0, hand!.hints) : [],
    answer: question && solved ? question.answer : null,
    payout: state.phase === "payout" || state.phase === "hand_complete" ? hand!.payout : null,
    lastHand: Boolean(hand && isLastHand(state)),
    events: state.events,
    stamp: stamp(state),
  };

  if (viewer.kind === "player") {
    const player = state.players.find((p) => p.id === viewer.id)!;
    view.me = {
      id: player.id,
      name: player.name,
      guess: hand?.guesses[player.id] ?? null,
      legal: legalActions(state, player.id),
    };
  }

  if (viewer.kind === "host") {
    view.host = {
      answer: question?.answer || "",
      hints: question ? [question.hint1, question.hint2] : [],
      source: question?.source || "",
      guesses: hand?.guesses || {},
      missing: state.phase === "guess" ? missingGuesses(state).map((p) => p.id) : [],
      legal: hand ? legalActions(state, hand.actor) : null,
      nextReveal:
        state.phase === "showdown" ? revealOrder(state).find((id) => !hand!.revealed.includes(id)) || "" : "",
      timerSeconds: state.settings.timerSeconds,
    };
  }

  return view;
}
