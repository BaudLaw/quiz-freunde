// Lautstaerken in Prozent. Die Vorgaben entsprechen der bisherigen Mischung.
export const DEFAULT_VOLUMES = { media: 100, effects: 100, tick: 40, music: 25 };

export type Volumes = typeof DEFAULT_VOLUMES;

export function normalizeVolumes(value: unknown): Volumes {
  const input = (value || {}) as Record<string, unknown>;
  const result = { ...DEFAULT_VOLUMES };

  for (const key of Object.keys(result) as Array<keyof Volumes>) {
    const number = input[key];
    if (typeof number === "number" && Number.isFinite(number)) {
      result[key] = Math.min(100, Math.max(0, Math.round(number)));
    }
  }

  return result;
}
