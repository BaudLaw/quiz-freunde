// Spielregeln von "Higher or Lower" als reine Funktionen (ohne Datenbank).
import type { HlEvent, HlItem, HlPlayer, HlResult, HlSet, HlState } from "./types";

export const ITEMS_PER_SET = 11;
const PLACE_POINTS = [3, 2, 1];

// Zahlen in Schweizer, deutscher und englischer Schreibweise.
export function parseValue(input: unknown): number | null {
  if (typeof input === "number") return Number.isFinite(input) ? input : null;

  let text = String(input ?? "").replace(/[\s'’]/g, "");
  if (!text) return null;

  const commas = text.split(",").length - 1;
  const dots = text.split(".").length - 1;

  if (commas && dots) {
    // Das letzte Zeichen ist das Dezimaltrennzeichen.
    text =
      text.lastIndexOf(",") > text.lastIndexOf(".")
        ? text.replace(/\./g, "").replace(",", ".")
        : text.replace(/,/g, "");
  } else if (commas) {
    text = commas > 1 ? text.replace(/,/g, "") : text.replace(",", ".");
  } else if (dots > 1) {
    text = text.replace(/\./g, "");
  }

  if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
  return Number(text);
}

// Jahreszahlen bleiben ohne Tausendertrennzeichen.
export function formatValue(value: number, unit: string) {
  const number = value.toLocaleString("de-CH", {
    useGrouping: Math.abs(value) >= 10000,
    maximumFractionDigits: 6,
  });
  return unit && !/^jahr/i.test(unit) ? `${number} ${unit}` : number;
}

export function validateSet(title: string, items: { name: string; value: unknown }[]) {
  const errors: string[] = [];

  if (!title.trim()) errors.push("Titel fehlt.");
  if (items.length !== ITEMS_PER_SET) {
    errors.push(`Es braucht genau ${ITEMS_PER_SET} Antworten, aktuell ${items.length}.`);
  }

  const seen = new Map<number, string>();

  items.forEach((item, index) => {
    const label = item.name.trim() || `Antwort ${index + 1}`;
    if (!item.name.trim()) errors.push(`${label}: Name fehlt.`);

    const value = parseValue(item.value);
    if (value === null) {
      errors.push(`${label}: Wert fehlt oder ist keine Zahl.`);
    } else if (seen.has(value)) {
      errors.push(`${label} und ${seen.get(value)} haben denselben Wert.`);
    } else {
      seen.set(value, label);
    }
  });

  return errors;
}

export function shuffle<T>(items: T[], random: () => number = Math.random) {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

export const currentSet = (state: HlState): HlSet => state.sets[state.setIndex];

export function itemById(state: HlState, id: string): HlItem | undefined {
  return currentSet(state).items.find((item) => item.id === id);
}

function nextEvent(state: HlState, event: Omit<HlEvent, "seq">) {
  state.event = { ...event, seq: state.event.seq + 1 };
}

function startTurnTimer(state: HlState, now: number) {
  const seconds = state.settings.timerSeconds;
  state.timerEnd = seconds && state.phase === "playing" ? now + seconds * 1000 : 0;
  state.timerLeft = 0;
}

function startCategory(state: HlState, index: number, now: number, random: () => number) {
  const items = [...currentSetAt(state, index).items].sort((a, b) => a.value - b.value);
  const median = items[Math.floor(items.length / 2)];

  state.setIndex = index;
  state.placed = [median.id];
  state.open = shuffle(
    items.filter((item) => item.id !== median.id).map((item) => item.id),
    random
  );
  state.phase = "playing";
  // Jede Kategorie beginnt eine Person weiter.
  state.start = index % state.players.length;
  state.turn = state.start;
  state.round = 1;
  state.suddenDeath = false;
  state.results = [];

  for (const player of state.players) {
    player.lives = state.settings.lives;
    player.categoryCorrect = 0;
    player.outRound = null;
  }

  nextEvent(state, { type: "category" });
  startTurnTimer(state, now);
}

const currentSetAt = (state: HlState, index: number) => state.sets[index];

export function createGame(
  names: string[],
  sets: HlSet[],
  settings: { lives: number; timerSeconds: number },
  now: number,
  random: () => number = Math.random
): HlState {
  const state: HlState = {
    settings,
    players: names.map((name, index) => ({
      id: `p${index + 1}`,
      name,
      lives: settings.lives,
      points: 0,
      correct: 0,
      categoryCorrect: 0,
      livesTotal: 0,
      outRound: null,
    })),
    sets,
    setIndex: 0,
    placed: [],
    open: [],
    phase: "playing",
    turn: 0,
    start: 0,
    round: 1,
    suddenDeath: false,
    results: [],
    timerEnd: 0,
    timerLeft: 0,
    event: { seq: 0, type: "none" },
  };

  startCategory(state, 0, now, random);
  return state;
}

// Wer besser ist: lebt > spaeter raus; dann Herzen, dann richtige Einordnungen.
function compareCategory(a: HlPlayer, b: HlPlayer) {
  const survival = (p: HlPlayer) => (p.lives > 0 ? Number.MAX_SAFE_INTEGER : p.outRound ?? 0);
  return (
    survival(b) - survival(a) ||
    b.lives - a.lives ||
    b.categoryCorrect - a.categoryCorrect
  );
}

// Punkte gibt es erst mit der Aufloesung des Boards.
function scoreCategory(state: HlState) {
  if (state.results.length) return;

  const ranked = [...state.players].sort(compareCategory);
  const results: HlResult[] = ranked.map((player) => {
    // Gleichstand: gleicher Platz und gleiche Punkte.
    const better = ranked.filter((other) => compareCategory(other, player) < 0).length;
    return { playerId: player.id, place: better + 1, points: PLACE_POINTS[better] ?? 0 };
  });

  for (const player of state.players) {
    player.points += results.find((r) => r.playerId === player.id)!.points;
    player.livesTotal += player.lives;
  }

  state.results = results;
}

function halt(state: HlState, phase: "noLives" | "categoryDone") {
  state.phase = phase;
  state.timerEnd = 0;
  state.timerLeft = 0;
}

// Naechster lebender Spieler; am Ende der Runde wird abgerechnet.
function advance(state: HlState, now: number) {
  const count = state.players.length;
  const offset = (index: number) => (index - state.start + count) % count;

  if (state.open.length === 0) return halt(state, "categoryDone");

  for (let step = offset(state.turn) + 1; step < count; step++) {
    const index = (state.start + step) % count;
    if (state.players[index].lives > 0) {
      state.turn = index;
      return startTurnTimer(state, now);
    }
  }

  // Runde zu Ende.
  const alive = state.players.filter((player) => player.lives > 0);

  if (alive.length === 1) return halt(state, "categoryDone");
  if (alive.length === 0) return halt(state, "noLives");

  nextRound(state, now);
}

function nextRound(state: HlState, now: number) {
  const count = state.players.length;
  state.round += 1;
  for (let step = 0; step < count; step++) {
    const index = (state.start + step) % count;
    if (state.players[index].lives > 0) {
      state.turn = index;
      break;
    }
  }
  startTurnTimer(state, now);
}

export function isCorrectPosition(state: HlState, itemId: string, position: number) {
  const value = itemById(state, itemId)!.value;
  const left = position > 0 ? itemById(state, state.placed[position - 1])! : null;
  const right = position < state.placed.length ? itemById(state, state.placed[position])! : null;

  return (left === null || value > left.value) && (right === null || value < right.value);
}

export type HlAction =
  | { type: "place"; itemId: string; position: number }
  | { type: "skip" }
  | { type: "lives"; playerId: string; delta: number }
  | { type: "timer"; command: "start" | "pause" | "reset" }
  | { type: "suddenDeath" }
  | { type: "reveal" }
  | { type: "next" }
  | { type: "end" };

// Liefert den neuen Stand oder wirft bei einem unmoeglichen Zug.
export function applyAction(
  previous: HlState,
  action: HlAction,
  now: number,
  random: () => number = Math.random
): HlState {
  const state: HlState = structuredClone(previous);
  const playing = () => {
    if (state.phase !== "playing") throw new Error("Die Kategorie läuft nicht.");
  };

  switch (action.type) {
    case "place": {
      playing();
      const { itemId, position } = action;
      if (!state.open.includes(itemId)) throw new Error("Diese Antwort ist nicht verfügbar.");
      if (!Number.isInteger(position) || position < 0 || position > state.placed.length) {
        throw new Error("Diese Position gibt es nicht.");
      }

      const player = state.players[state.turn];

      if (isCorrectPosition(state, itemId, position)) {
        state.placed.splice(position, 0, itemId);
        state.open = state.open.filter((id) => id !== itemId);
        player.correct += 1;
        player.categoryCorrect += 1;
        nextEvent(state, { type: "correct", itemId, playerId: player.id });
      } else {
        player.lives = Math.max(0, player.lives - 1);
        if (player.lives === 0) player.outRound = state.round;
        nextEvent(state, { type: "wrong", itemId, playerId: player.id });
      }

      advance(state, now);
      return state;
    }
    case "skip":
      playing();
      nextEvent(state, { type: "none" });
      advance(state, now);
      return state;
    case "lives": {
      playing();
      const index = state.players.findIndex((p) => p.id === action.playerId);
      if (index < 0) throw new Error("Spieler nicht gefunden.");
      const player = state.players[index];
      player.lives = Math.min(9, Math.max(0, player.lives + Math.sign(action.delta)));
      player.outRound = player.lives === 0 ? player.outRound ?? state.round : null;
      nextEvent(state, { type: "none" });
      if (index === state.turn && player.lives === 0) advance(state, now);
      return state;
    }
    case "timer": {
      playing();
      const full = state.settings.timerSeconds * 1000;
      if (!full) throw new Error("Für dieses Spiel ist kein Timer eingestellt.");

      if (action.command === "pause" && state.timerEnd) {
        state.timerLeft = Math.max(0, state.timerEnd - now);
        state.timerEnd = 0;
      } else if (action.command === "start" && !state.timerEnd) {
        state.timerEnd = now + (state.timerLeft || full);
        state.timerLeft = 0;
      } else if (action.command === "reset") {
        startTurnTimer(state, now);
      }
      return state;
    }
    case "suddenDeath":
      if (state.phase !== "noLives") throw new Error("Es gibt gerade kein Stechen.");
      // Wer in dieser Runde rausflog, spielt mit einem Herz weiter.
      for (const player of state.players) {
        if (player.outRound === state.round) {
          player.lives = 1;
          player.outRound = null;
        }
      }
      if (!state.players.some((player) => player.lives > 0)) {
        throw new Error("Niemand kann weiterspielen.");
      }
      state.phase = "playing";
      state.suddenDeath = true;
      nextEvent(state, { type: "none" });
      nextRound(state, now);
      return state;
    case "reveal":
      if (state.phase !== "categoryDone" && state.phase !== "noLives") {
        throw new Error("Die Kategorie läuft noch.");
      }
      scoreCategory(state);
      state.phase = "revealed";
      nextEvent(state, { type: "none" });
      return state;
    case "next":
      if (state.phase !== "revealed") throw new Error("Zuerst das Board auflösen.");
      if (state.setIndex + 1 < state.sets.length) {
        startCategory(state, state.setIndex + 1, now, random);
      } else {
        state.phase = "finished";
        nextEvent(state, { type: "finished" });
      }
      return state;
    case "end":
      if (state.phase === "finished") return state;
      // Eine abgebrochene Kategorie gibt keine Punkte, eine fertige schon.
      if (state.phase === "categoryDone" || state.phase === "noLives") scoreCategory(state);
      state.phase = "finished";
      state.timerEnd = 0;
      state.timerLeft = 0;
      nextEvent(state, { type: "finished" });
      return state;
    default:
      throw new Error("Unbekannte Aktion.");
  }
}

// Endstand: Punkte, dann uebrige Leben, dann richtige Einordnungen.
export function finalRanking(players: HlPlayer[]) {
  const compare = (a: HlPlayer, b: HlPlayer) =>
    b.points - a.points || b.livesTotal - a.livesTotal || b.correct - a.correct;

  return [...players].sort(compare).map((player) => ({
    ...player,
    place: players.filter((other) => compare(other, player) < 0).length + 1,
  }));
}
