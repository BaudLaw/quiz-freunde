import { formatNumber } from "@/lib/casino/numbers";

const DENOMINATIONS = [1000, 500, 100, 50, 25, 10, 5, 1];

export const chips = (value: number) => formatNumber(String(value));

// Groesster Chip, der ungefaehr einem Zehntel des Startguthabens entspricht.
// So werden die Stapel mit dem Guthaben sichtbar hoeher.
function stacks(amount: number, unit: number) {
  const result: { value: number; count: number }[] = [];
  let rest = amount;

  for (const value of DENOMINATIONS.filter((d) => d <= unit)) {
    let count = Math.floor(rest / value);
    rest -= count * value;
    while (count > 0 && result.length < 5) {
      result.push({ value, count: Math.min(count, 10) });
      count -= 10;
    }
  }
  return result;
}

export function ChipStacks({ amount, startChips, size = 40 }: { amount: number; startChips: number; size?: number }) {
  const unit = [...DENOMINATIONS].find((d) => d <= startChips / 10) || 1;
  const step = size * 0.11;
  const height = size * 0.4;

  return (
    <div aria-hidden className="flex items-end" style={{ gap: size * 0.06, minHeight: height }}>
      {stacks(amount, unit).map((stack, index) => (
        <div key={index} className="relative" style={{ width: size, height: height + (stack.count - 1) * step }}>
          {Array.from({ length: stack.count }, (_, chip) => (
            <img
              key={chip}
              src={`/casino/chip-side-${stack.value}.svg`}
              alt=""
              className="absolute left-0"
              style={{ width: size, bottom: chip * step }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
