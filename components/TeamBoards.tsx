import { teamGroups, type TeamPlayer } from "@/lib/teams";

export default function TeamBoards({
  players,
  activePlayer,
  turnPlayer,
  buzzed = [],
  ranked = false,
}: {
  players: TeamPlayer[];
  activePlayer?: string;
  turnPlayer?: string;
  buzzed?: string[];
  ranked?: boolean;
}) {
  const groups = teamGroups(players);
  if (ranked) groups.sort((a, b) => b.score - a.score);

  return (
    <div
      className="grid w-full gap-3"
      style={{ gridTemplateColumns: `repeat(${Math.max(groups.length, 1)}, minmax(0, 1fr))` }}
    >
      {groups.map((group, index) => (
        <div
          key={group.team?.id ?? group.members[0].player_name}
          data-team={group.team?.name || "ohne"}
          className={`min-w-0 rounded-2xl border-4 px-3 py-2 ${
            group.team?.box || "border-slate-600 bg-slate-900/90"
          }`}
        >
          <p className={`flex justify-between gap-2 font-black ${ranked ? "text-4xl" : "text-xl"}`}>
            <span className="truncate">
              {ranked && `${index + 1}. `}
              {group.team ? `Team ${group.team.name}` : "Ohne Gruppe"}
            </span>
            <span>{group.score}</span>
          </p>
          <div className="mt-1 flex flex-wrap gap-1">
            {group.members.map((player) => {
              const name = player.player_name;
              const active = name === activePlayer;

              return (
                <span
                  key={name}
                  className={`max-w-full truncate rounded-lg border-2 px-2 font-bold ${
                    ranked ? "text-2xl" : "text-base"
                  } ${
                    active
                      ? "border-white bg-white text-black"
                      : "border-white/30 bg-black/30 text-white"
                  }`}
                >
                  {buzzed.includes(name) ? "⚡ " : name === turnPlayer ? "▶ " : ""}
                  {name}
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
