// Farbthemen fuer den Fernseher: ersetzt die Cyan-Toene von Tailwind.
export const THEMES = {
  cyan: { label: "Standard", shades: null },
  gold: { label: "Gold", shades: ["#fcd34d", "#fbbf24", "#f59e0b", "#451a03"] },
  violet: { label: "Violett", shades: ["#c4b5fd", "#a78bfa", "#8b5cf6", "#2e1065"] },
  green: { label: "Grün", shades: ["#6ee7b7", "#34d399", "#10b981", "#022c22"] },
} as const;

export type Theme = keyof typeof THEMES;

export function themeVars(theme: Theme) {
  const shades = THEMES[theme]?.shades;
  if (!shades) return {};
  const [light, mid, strong, dark] = shades;
  return {
    "--color-cyan-300": light,
    "--color-cyan-400": mid,
    "--color-cyan-500": strong,
    "--color-cyan-950": dark,
  };
}
