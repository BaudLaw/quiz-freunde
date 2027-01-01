// Ein schlichtes Symbol je Spielmodus fuer die Navigation.
const PATHS: Record<string, string> = {
  jeopardy: "M3 4h5v4H3zM10 4h4v4h-4zM16 4h5v4h-5zM3 10h5v4H3zM10 10h4v4h-4zM16 10h5v4h-5zM3 16h5v4H3zM10 16h4v4h-4zM16 16h5v4h-5z",
  "higher-lower": "M7 3l4 5H8v8H6V8H3zM17 21l-4-5h3V8h2v8h3z",
  bluff: "M3 4h13v10H9l-4 4v-4H3zM18 8h3v10h-2v3l-4-3h-4v-2h7z",
};

export default function ModeIcon({ id }: { id: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="currentColor">
      <path d={PATHS[id]} />
    </svg>
  );
}
