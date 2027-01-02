// Regeln von Quiz Casino, ohne Datenbank und Oberflaeche. Jede Aktion nimmt
// einen Stand und liefert einen neuen.
import { distance } from "./numbers";
import type {
  ActionType,
  CasinoQuestion,
  CasinoSettings,
  CasinoState,
  Hand,
  Payout,
  Pot,
  Seat,
} from "./types";

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
export const DEFAULT_SETTINGS: CasinoSettings = {
  startChips: 1000,
  smallBlind: 10,
  blindEvery: 3,
  timerSeconds: 0,
};

export class Refused extends Error {}
function need(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Refused(message);
}

export function createState(settings: CasinoSettings, questions: CasinoQuestion[]): CasinoState {
  return {
    phase: "lobby",
    settings,
    questions,
    players: [],
    index: 0,
    hand: null,
    paused: false,
    timerEnd: 0,
    events: [],
    seq: 0,
  };
}

function emit(state: CasinoState, type: string, playerId?: string) {
  state.seq += 1;
  state.events = [...state.events.slice(-11), { seq: state.seq, type, playerId }];
}

const copy = (state: CasinoState): CasinoState => structuredClone(state);
const seat = (state: CasinoState, id: string) => state.players.find((p) => p.id === id)!;
const dealt = (state: CasinoState) => state.players.filter((p) => state.hand!.committed[p.id] !== undefined);
// Noch im Rennen um den Pot.
export const contenders = (state: CasinoState) =>
  state.hand ? dealt(state).filter((p) => !state.hand!.folded.includes(p.id)) : [];
// Kann noch setzen.
const canAct = (state: CasinoState) => contenders(state).filter((p) => p.chips > 0);

export const potTotal = (hand: Hand) => Object.values(hand.committed).reduce((a, b) => a + b, 0);

// Naechster Sitz im Uhrzeigersinn nach "from", fuer den die Bedingung gilt.
function nextSeat(players: Seat[], from: string, fits: (p: Seat) => boolean): string {
  const start = players.findIndex((p) => p.id === from);
  for (let step = 1; step <= players.length; step++) {
    const player = players[(start + step) % players.length];
    if (fits(player)) return player.id;
  }
  return "";
}

function pay(state: CasinoState, id: string, amount: number) {
  const hand = state.hand!;
  const player = seat(state, id);
  const paid = Math.min(amount, player.chips);
  player.chips -= paid;
  hand.street[id] = (hand.street[id] || 0) + paid;
  hand.committed[id] = (hand.committed[id] || 0) + paid;
  return paid;
}

export function blindsFor(settings: CasinoSettings, index: number) {
  const level = settings.blindEvery > 0 ? Math.floor(index / settings.blindEvery) : 0;
  const small = settings.smallBlind * 2 ** Math.min(level, 20);
  return { small, big: small * 2 };
}

function dealHand(state: CasinoState, dealer: string) {
  const alive = state.players.filter((p) => !p.out);
  const inGame = (p: Seat) => !p.out;
  // Zu zweit ist der Dealer zugleich Small Blind.
  const sb = alive.length === 2 ? dealer : nextSeat(state.players, dealer, inGame);
  const bb = nextSeat(state.players, sb, inGame);
  const { small, big } = blindsFor(state.settings, state.index);
  const zero = Object.fromEntries(alive.map((p) => [p.id, 0]));

  state.hand = {
    dealer,
    sb,
    bb,
    bigBlind: big,
    committed: { ...zero },
    street: { ...zero },
    round: 0,
    hints: 0,
    currentBet: big,
    lastRaise: big,
    acted: {},
    actor: "",
    turn: 0,
    folded: [],
    guesses: {},
    last: {},
    revealed: [],
    solution: false,
    payout: null,
  };
  pay(state, sb, small);
  pay(state, bb, big);
  state.hand.last = { [sb]: "Small Blind", [bb]: "Big Blind" };
  state.phase = "guess";
  state.timerEnd = 0;
  emit(state, "deal");
}

export function addPlayer(before: CasinoState, id: string, name: string) {
  const state = copy(before);
  need(state.phase === "lobby", "Das Spiel läuft schon.");
  need(state.players.length < MAX_PLAYERS, "Der Tisch ist voll.");
  need(!state.players.some((p) => p.name.toLowerCase() === name.toLowerCase()), "Name bereits vergeben.");
  state.players.push({ id, name, chips: state.settings.startChips, out: false });
  emit(state, "join", id);
  return state;
}

export function removePlayer(before: CasinoState, id: string) {
  const state = copy(before);
  need(state.phase === "lobby", "Während des Spiels bleibt der Platz besetzt.");
  state.players = state.players.filter((p) => p.id !== id);
  return state;
}

// dealerIndex: zufaellig vom Server gewaehlt.
export function startGame(before: CasinoState, dealerIndex: number) {
  const state = copy(before);
  need(state.phase === "lobby", "Das Spiel läuft schon.");
  need(state.players.length >= MIN_PLAYERS, `Es braucht mindestens ${MIN_PLAYERS} Spieler.`);
  dealHand(state, state.players[dealerIndex % state.players.length].id);
  return state;
}

export function submitGuess(before: CasinoState, id: string, guess: string) {
  const state = copy(before);
  const hand = state.hand;
  need(!state.paused, "Das Spiel ist pausiert.");
  need(state.phase === "guess" && hand, "Gerade wird nicht geschätzt.");
  need(contenders(state).some((p) => p.id === id), "Du bist in dieser Hand nicht dabei.");
  need(hand.guesses[id] === undefined, "Deine Schätzung steht schon fest.");
  hand.guesses[id] = guess;
  emit(state, "guess", id);
  return state;
}

export const missingGuesses = (state: CasinoState) =>
  contenders(state).filter((p) => state.hand!.guesses[p.id] === undefined);

// Fehlt jemandem die Schaetzung (Handy weg), setzt der Host die Person fuer
// diese Hand aus. Ihre Blinds bleiben im Pot.
export function sitOut(before: CasinoState, id: string) {
  const state = copy(before);
  const hand = state.hand;
  need(state.phase === "guess" && hand, "Nur während der Schätzphase.");
  need(missingGuesses(state).some((p) => p.id === id), "Diese Person hat schon geschätzt.");
  hand.folded.push(id);
  hand.last[id] = "Ausgesetzt";
  emit(state, "fold", id);
  if (contenders(state).length === 1) settle(state);
  return state;
}

function needsAction(state: CasinoState, player: Seat) {
  const hand = state.hand!;
  if (hand.folded.includes(player.id) || player.chips === 0) return false;
  if ((hand.street[player.id] || 0) < hand.currentBet) {
    // Niemand sonst mit Chips und kein hoeherer Einsatz im Weg: nichts zu tun.
    const others = contenders(state).filter((p) => p.id !== player.id);
    const highest = Math.max(0, ...others.map((p) => hand.street[p.id] || 0));
    return others.some((p) => p.chips > 0) || (hand.street[player.id] || 0) < highest;
  }
  return hand.acted[player.id] === undefined && canAct(state).length > 1;
}

// Nach "from" weitergeben; leer, wenn die Runde fertig ist.
function moveOn(state: CasinoState, from: string) {
  const hand = state.hand!;
  if (contenders(state).length === 1) return settle(state);
  hand.actor = nextSeat(state.players, from, (p) => hand.committed[p.id] !== undefined && needsAction(state, p));
}

export function startBetting(before: CasinoState) {
  const state = copy(before);
  const hand = state.hand;
  need(state.phase === "guess" || state.phase === "hint", "Jetzt beginnt keine Setzrunde.");
  need(hand, "Keine Hand.");
  need(!missingGuesses(state).length || state.phase !== "guess", "Noch haben nicht alle geschätzt.");

  hand.round += 1;
  if (hand.round > 1) {
    hand.street = Object.fromEntries(Object.keys(hand.street).map((id) => [id, 0]));
    hand.currentBet = 0;
    hand.lastRaise = hand.bigBlind;
    hand.acted = {};
    hand.last = Object.fromEntries(
      Object.entries(hand.last).filter(([id, text]) => hand.folded.includes(id) || text === "All-in")
    );
  }
  state.phase = "betting";
  state.timerEnd = 0;
  // Zuerst links vom Big Blind, spaeter links vom Dealer.
  moveOn(state, hand.round === 1 ? hand.bb : hand.dealer);
  return state;
}

export type Legal = {
  actions: ActionType[];
  toCall: number;
  // Grenzen fuer Bet oder Raise, als Gesamtbetrag dieser Setzrunde.
  min: number;
  max: number;
};

export function legalActions(state: CasinoState, id: string): Legal | null {
  const hand = state.hand;
  if (state.phase !== "betting" || !hand || !id || hand.actor !== id || state.paused) return null;
  const player = seat(state, id);
  const mine = hand.street[id] || 0;
  const toCall = Math.max(0, hand.currentBet - mine);
  const max = mine + player.chips;
  const opponents = canAct(state).filter((p) => p.id !== id).length;
  // Wer schon gehandelt hat, darf erst nach einer vollen Erhoehung wieder.
  const reopened = hand.acted[id] === undefined || hand.currentBet - hand.acted[id] >= hand.lastRaise;
  const mayRaise = opponents > 0 && reopened && max > hand.currentBet;

  const actions: ActionType[] = [];
  if (toCall > 0) actions.push("fold", "call");
  else actions.push("check");
  let min = 0;
  if (mayRaise) {
    actions.push(hand.currentBet === 0 ? "bet" : "raise");
    min = Math.min(max, hand.currentBet === 0 ? hand.bigBlind : hand.currentBet + hand.lastRaise);
  }
  if (mayRaise || (toCall > 0 && player.chips <= toCall)) actions.push("allin");

  return { actions, toCall: Math.min(toCall, player.chips), min, max: mayRaise ? max : 0 };
}

export function act(before: CasinoState, id: string, type: ActionType, to?: number) {
  const state = copy(before);
  const legal = legalActions(state, id);
  need(legal, state.paused ? "Das Spiel ist pausiert." : "Du bist nicht am Zug.");
  need(legal.actions.includes(type), "Diese Aktion ist jetzt nicht möglich.");
  const hand = state.hand!;
  const player = seat(state, id);
  const mine = hand.street[id] || 0;
  let label = "";

  if (type === "fold") {
    hand.folded.push(id);
    label = "Fold";
  } else if (type === "check") {
    label = "Check";
  } else if (type === "call") {
    pay(state, id, legal.toCall);
    label = "Call";
  } else {
    const target = type === "allin" ? mine + player.chips : Number(to);
    need(Number.isSafeInteger(target), "Bitte einen ganzen Betrag wählen.");
    if (type !== "allin") {
      need(target >= legal.min, `Mindestens ${legal.min}.`);
      need(target <= legal.max, `Höchstens ${legal.max}.`);
    }
    pay(state, id, target - mine);
    if (target > hand.currentBet) {
      const raise = target - hand.currentBet;
      // Ein kleines All-in hebt den Einsatz, aber nicht das Mindest-Raise.
      if (raise >= hand.lastRaise) hand.lastRaise = raise;
      label = hand.currentBet === 0 ? "Bet" : "Raise";
      hand.currentBet = target;
    } else {
      label = "Call";
    }
  }
  if (player.chips === 0 && type !== "fold") label = "All-in";

  hand.last[id] = label;
  hand.acted[id] = hand.currentBet;
  hand.turn += 1;
  state.timerEnd = 0;
  emit(state, label === "All-in" ? "allin" : label.toLowerCase(), id);
  moveOn(state, id);
  return state;
}

// Host handelt fuer eine Person ohne Verbindung: checken, sonst folden.
export function forceAction(before: CasinoState) {
  const id = before.hand?.actor || "";
  const legal = legalActions(before, id);
  need(legal, "Gerade ist niemand am Zug.");
  return act(before, id, legal.actions.includes("check") ? "check" : "fold");
}

export function showHint(before: CasinoState) {
  const state = copy(before);
  const hand = state.hand;
  need(state.phase === "betting" && hand && !hand.actor, "Zuerst die Setzrunde abschliessen.");
  need(hand.hints < 2 && hand.round === hand.hints + 1, "Es gibt keinen weiteren Hinweis.");
  hand.hints += 1;
  state.phase = "hint";
  state.timerEnd = 0;
  emit(state, "hint");
  return state;
}

// Einsaetze in Pots schichten. Was nur eine Person gesetzt hat, geht zurueck.
export function buildPots(committed: Record<string, number>, folded: string[]) {
  const pots: Pot[] = [];
  const refunds: Record<string, number> = {};
  const levels = [...new Set(Object.values(committed).filter((v) => v > 0))].sort((a, b) => a - b);
  let previous = 0;
  // Schichten, fuer die nur Ausgestiegene bezahlt haben.
  let orphaned = 0;

  for (const level of levels) {
    const paying = Object.keys(committed).filter((id) => committed[id] >= level);
    const amount = (level - previous) * paying.length;
    previous = level;

    if (paying.length === 1) {
      refunds[paying[0]] = (refunds[paying[0]] || 0) + amount;
      continue;
    }
    const eligible = paying.filter((id) => !folded.includes(id));
    const last = pots[pots.length - 1];
    if (!eligible.length) {
      if (last) last.amount += amount;
      else orphaned += amount;
    } else if (last && last.eligible.join() === eligible.join()) {
      last.amount += amount;
    } else {
      pots.push({ amount: amount + orphaned, eligible });
      orphaned = 0;
    }
  }
  return { pots, refunds };
}

function settlement(state: CasinoState): Payout {
  const hand = state.hand!;
  const alive = contenders(state).map((p) => p.id);
  const layers = buildPots(hand.committed, hand.folded);
  const answer = state.questions[state.index].answer;
  // Sitzreihenfolge ab links vom Dealer, fuer Restchips.
  const start = state.players.findIndex((p) => p.id === hand.dealer);
  const order = state.players.map((_, i) => state.players[(start + 1 + i) % state.players.length].id);

  // Haben alle anderen aufgegeben, zaehlt keine Schaetzung.
  if (alive.length === 1) {
    const amount = layers.pots.reduce((sum, pot) => sum + pot.amount, 0);
    return {
      refunds: layers.refunds,
      pots: amount
        ? [{ amount, eligible: alive, winners: alive, shares: { [alive[0]]: amount } }]
        : [],
    };
  }

  return {
    refunds: layers.refunds,
    pots: layers.pots.map((pot) => {
      const errors = pot.eligible.map((id) => ({ id, error: distance(hand.guesses[id], answer) }));
      const best = errors.reduce((a, b) => (b.error < a ? b.error : a), errors[0].error);
      const winners = order.filter((id) => errors.some((e) => e.id === id && e.error === best));
      const shares: Record<string, number> = {};
      winners.forEach((id, i) => {
        shares[id] = Math.floor(pot.amount / winners.length) + (i < pot.amount % winners.length ? 1 : 0);
      });
      return { ...pot, winners, shares };
    }),
  };
}

function settle(state: CasinoState) {
  const hand = state.hand!;
  hand.actor = "";
  hand.payout = settlement(state);
  state.phase = "payout";
  state.timerEnd = 0;
  emit(state, "settled");
}

export function startShowdown(before: CasinoState) {
  const state = copy(before);
  const hand = state.hand;
  need(state.phase === "betting" && hand && !hand.actor, "Zuerst die Setzrunde abschliessen.");
  need(hand.round === 3, "Zuerst beide Hinweise zeigen.");
  state.phase = "showdown";
  state.timerEnd = 0;
  emit(state, "showdown");
  return state;
}

// Karten werden links vom Dealer beginnend aufgedeckt.
export function revealOrder(state: CasinoState) {
  const hand = state.hand!;
  const start = state.players.findIndex((p) => p.id === hand.dealer);
  const alive = new Set(contenders(state).map((p) => p.id));
  return state.players
    .map((_, i) => state.players[(start + 1 + i) % state.players.length].id)
    .filter((id) => alive.has(id));
}

export function reveal(before: CasinoState) {
  const state = copy(before);
  const hand = state.hand;
  need(state.phase === "showdown" && hand, "Gerade ist kein Showdown.");
  const next = revealOrder(state).find((id) => !hand.revealed.includes(id));
  need(next, "Alle Karten liegen offen.");
  hand.revealed.push(next);
  emit(state, "reveal", next);
  return state;
}

export function showSolution(before: CasinoState) {
  const state = copy(before);
  const hand = state.hand;
  need(state.phase === "showdown" && hand, "Gerade ist kein Showdown.");
  need(revealOrder(state).every((id) => hand.revealed.includes(id)), "Zuerst alle Karten aufdecken.");
  hand.solution = true;
  settle(state);
  return state;
}

export function payOut(before: CasinoState) {
  const state = copy(before);
  const hand = state.hand;
  // Genau einmal: danach ist die Phase eine andere.
  need(state.phase === "payout" && hand?.payout, "Es gibt nichts auszuzahlen.");
  for (const [id, amount] of Object.entries(hand.payout.refunds)) seat(state, id).chips += amount;
  for (const pot of hand.payout.pots) {
    for (const [id, amount] of Object.entries(pot.shares)) seat(state, id).chips += amount;
  }
  for (const player of state.players) if (player.chips === 0) player.out = true;
  hand.solution = true;
  state.phase = "hand_complete";
  emit(state, "payout", hand.payout.pots[0]?.winners[0]);
  return state;
}

export const isLastHand = (state: CasinoState) =>
  state.index + 1 >= state.questions.length || state.players.filter((p) => !p.out).length < 2;

export function nextHand(before: CasinoState) {
  const state = copy(before);
  need(state.phase === "hand_complete" && state.hand, "Die Hand ist noch nicht ausbezahlt.");
  if (isLastHand(state)) {
    state.phase = "finished";
    emit(state, "finished");
    return state;
  }
  const dealer = nextSeat(state.players, state.hand.dealer, (p) => !p.out);
  state.index += 1;
  dealHand(state, dealer);
  return state;
}

// Vorzeitig beenden: Einsaetze einer offenen Hand gehen zurueck.
export function finishGame(before: CasinoState) {
  const state = copy(before);
  need(state.phase !== "finished", "Das Spiel ist schon beendet.");
  if (state.hand && state.phase !== "hand_complete") {
    for (const [id, amount] of Object.entries(state.hand.committed)) seat(state, id).chips += amount;
    state.hand = null;
  }
  state.phase = "finished";
  state.paused = false;
  emit(state, "finished");
  return state;
}

export function ranking(players: Seat[]) {
  const sorted = [...players].sort((a, b) => b.chips - a.chips);
  return sorted.map((player) => ({
    ...player,
    place: sorted.findIndex((p) => p.chips === player.chips) + 1,
  }));
}
