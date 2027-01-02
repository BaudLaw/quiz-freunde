// Was der Fernseher gerade zeigt, plus die Einstellungen aus dem Zahnrad.
import { THEMES, type Theme } from "./themes";
import { DEFAULT_VOLUMES, normalizeVolumes, type Volumes } from "@/lib/volumes";

export type TvMode = "" | "jeopardy" | "higher-lower" | "bluff" | "quiz-casino";

export type TvState = {
  mode: TvMode;
  code: string;
  blank: boolean;
  rules: boolean;
  volumes: Volumes;
  master: number;
  muted: boolean;
  theme: Theme;
  brightness: number;
  scale: number;
  animations: boolean;
  // Jeopardy
  timer: number;
  jackpot: boolean;
  // Wird fuer den Testton hochgezaehlt.
  test: number;
};

export const DEFAULT_TV: TvState = {
  mode: "",
  code: "",
  blank: false,
  rules: false,
  volumes: DEFAULT_VOLUMES,
  master: 100,
  muted: false,
  theme: "cyan",
  brightness: 100,
  scale: 100,
  animations: true,
  timer: 30,
  jackpot: true,
  test: 0,
};

const MODE_IDS: TvMode[] = ["", "jeopardy", "higher-lower", "bluff", "quiz-casino"];

// Uebernimmt nur bekannte und gueltige Angaben.
export function mergeTv(current: unknown, patch: unknown): TvState {
  const base = { ...DEFAULT_TV, ...((current || {}) as Partial<TvState>) };
  const next = (patch || {}) as Record<string, unknown>;
  const result: TvState = { ...base, volumes: normalizeVolumes(base.volumes) };

  if (MODE_IDS.includes(next.mode as TvMode)) result.mode = next.mode as TvMode;
  if (typeof next.code === "string" && /^[A-Za-z0-9]{0,8}$/.test(next.code)) {
    result.code = next.code.toUpperCase();
  }
  for (const key of ["blank", "rules", "muted", "animations", "jackpot"] as const) {
    if (typeof next[key] === "boolean") result[key] = next[key] as boolean;
  }
  const ranges = { master: [0, 100], brightness: [60, 140], scale: [85, 100], timer: [5, 120] } as const;
  for (const key of ["master", "brightness", "scale", "timer"] as const) {
    const value = next[key];
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    const [min, max] = ranges[key];
    result[key] = Math.min(max, Math.max(min, Math.round(value)));
  }
  if (typeof next.theme === "string" && Object.hasOwn(THEMES, next.theme)) {
    result.theme = next.theme as Theme;
  }
  if (next.volumes) result.volumes = normalizeVolumes({ ...result.volumes, ...(next.volumes as object) });
  if (next.test === true) result.test = base.test + 1;

  // Neuer Modus oder neues Spiel: Regeln und Pause verschwinden.
  if (result.mode !== base.mode || result.code !== base.code) {
    result.blank = false;
    result.rules = false;
  }

  return result;
}

// Die Lautstaerken, wie sie der Fernseher wirklich abspielt.
export function effectiveVolumes(state: TvState): Volumes {
  const factor = state.muted || state.blank ? 0 : state.master / 100;
  const volumes = { ...state.volumes };
  for (const key of Object.keys(volumes) as (keyof Volumes)[]) {
    volumes[key] = Math.round(volumes[key] * factor);
  }
  return volumes;
}
