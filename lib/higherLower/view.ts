// Was Display und Host zu sehen bekommen. Werte offener Antworten fehlen hier
// bewusst: Das Display ist oeffentlich erreichbar.
import { currentSet, itemById } from "./engine";
import type { HlPlayer, HlSetMeta, HlState } from "./types";

export type HlCard = {
  id: string;
  name: string;
  image: string;
  value?: number;
  // Bei der Aufloesung: wurde von niemandem eingeordnet.
  missed?: boolean;
};

export type HlView = Pick<
  HlState,
  "phase" | "turn" | "round" | "suddenDeath" | "results" | "timerEnd" | "timerLeft" | "event"
> & {
  code: string;
  version: number;
  serverNow: number;
  timerSeconds: number;
  maxLives: number;
  set: HlSetMeta;
  setIndex: number;
  setCount: number;
  placed: HlCard[];
  open: HlCard[];
  players: HlPlayer[];
  // Nur fuer den Host.
  solutions?: HlCard[];
  canUndo?: boolean;
};

export function publicView(code: string, version: number, state: HlState): HlView {
  const { items, id: _id, ...meta } = currentSet(state);
  void items;
  void _id;

  const sorted = [...currentSet(state).items].sort((a, b) => a.value - b.value);
  const startId = sorted[Math.floor(sorted.length / 2)].id;
  const revealed = state.phase === "revealed";

  return {
    code,
    version,
    serverNow: Date.now(),
    phase: state.phase,
    turn: state.turn,
    round: state.round,
    suddenDeath: state.suddenDeath,
    results: state.results,
    timerEnd: state.timerEnd,
    timerLeft: state.timerLeft,
    timerSeconds: state.settings.timerSeconds,
    maxLives: state.settings.lives,
    event: state.event,
    set: meta,
    setIndex: state.setIndex,
    setCount: state.sets.length,
    players: state.players,
    // Werte bleiben bis zur Aufloesung verdeckt; nur die Startkarte zeigt ihren.
    placed: revealed
      ? sorted.map((item) => ({ ...item, missed: !state.placed.includes(item.id) }))
      : state.placed.map((id) => {
          const { name, image, value } = itemById(state, id)!;
          return id === startId ? { id, name, image, value } : { id, name, image };
        }),
    open: revealed
      ? []
      : state.open.map((id) => {
          const { name, image } = itemById(state, id)!;
          return { id, name, image };
        }),
  };
}

export function hostView(code: string, version: number, state: HlState, undoSteps: number): HlView {
  return {
    ...publicView(code, version, state),
    solutions: [...currentSet(state).items].sort((a, b) => a.value - b.value),
    canUndo: undoSteps > 0,
  };
}
