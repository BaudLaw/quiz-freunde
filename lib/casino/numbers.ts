// Schaetzungen exakt als ganze Zahlen in Millionsteln, damit es bei
// Gleichstaenden keine Rundungsfehler gibt.
const SCALE = 6;

// "405'000", "1,5" oder "1.5"; null, wenn es keine Zahl ist.
export function parseNumber(input: unknown): string | null {
  if (typeof input !== "string" && typeof input !== "number") return null;
  const text = String(input).replace(/['’\s]/g, "").replace(",", ".");
  const match = /^(-?)(\d{1,15})(?:\.(\d{1,6}))?$/.exec(text);
  if (!match) return null;
  const [, sign, whole, decimals = ""] = match;
  const fraction = decimals.replace(/0+$/, "");
  const clean = `${BigInt(whole)}${fraction ? `.${fraction}` : ""}`;
  return sign && clean !== "0" ? `-${clean}` : clean;
}

function scaled(value: string) {
  const negative = value.startsWith("-");
  const [whole, decimals = ""] = value.replace("-", "").split(".");
  const result = BigInt(whole + decimals.padEnd(SCALE, "0"));
  return negative ? -result : result;
}

export function distance(a: string, b: string) {
  const difference = scaled(a) - scaled(b);
  return difference < BigInt(0) ? -difference : difference;
}

export function unscale(value: bigint) {
  const digits = value.toString().padStart(SCALE + 1, "0");
  const fraction = digits.slice(-SCALE).replace(/0+$/, "");
  return `${digits.slice(0, -SCALE)}${fraction ? `.${fraction}` : ""}`;
}

// Schweizer Schreibweise: 405’000.5
export function formatNumber(value: string) {
  const [whole, decimals] = value.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, "’");
  return decimals ? `${grouped}.${decimals}` : grouped;
}
