export type TeamPlayer = {
  id?: string;
  player_name: string;
  score?: number | null;
  team?: number | null;
  created_at?: string | number;
};

export const TEAMS = [
  { id: 1, name: "Rot", box: "border-red-500 bg-red-950/80", solid: "bg-red-600 text-white" },
  { id: 2, name: "Blau", box: "border-blue-500 bg-blue-950/80", solid: "bg-blue-600 text-white" },
  { id: 3, name: "Grün", box: "border-green-500 bg-green-950/80", solid: "bg-green-600 text-white" },
  { id: 4, name: "Gelb", box: "border-yellow-400 bg-yellow-950/80", solid: "bg-yellow-400 text-black" },
];

export function teamOf(players: TeamPlayer[], name: string | null | undefined) {
  const id = players.find((player) => player.player_name === name)?.team;
  return TEAMS.find((team) => team.id === id) || null;
}

export function hasTeams(players: TeamPlayer[]) {
  return players.some((player) => Number(player.team) > 0);
}

// Ohne Gruppe zaehlt jeder Spieler fuer sich.
export function sameTeam(players: TeamPlayer[], a: string, b: string) {
  if (a === b) return true;
  const team = teamOf(players, a);
  return !!team && teamOf(players, b)?.id === team.id;
}

function byJoinOrder(a: TeamPlayer, b: TeamPlayer) {
  const first = String(a.created_at ?? "") + String(a.id ?? "");
  const second = String(b.created_at ?? "") + String(b.id ?? "");
  return first < second ? -1 : first > second ? 1 : 0;
}

// Gruppen in fester Farbreihenfolge, danach Spieler ohne Gruppe einzeln.
export function teamGroups(players: TeamPlayer[]) {
  const ordered = [...players].sort(byJoinOrder);
  const groups = TEAMS.map((team) => ({
    team: team as (typeof TEAMS)[number] | null,
    members: ordered.filter((player) => player.team === team.id),
  })).filter((group) => group.members.length > 0);

  for (const player of ordered) {
    if (!TEAMS.some((team) => team.id === player.team)) {
      groups.push({ team: null, members: [player] });
    }
  }

  return groups.map((group) => ({
    ...group,
    score: group.members.reduce((sum, player) => sum + Number(player.score || 0), 0),
  }));
}

// Die Gruppen wechseln sich ab, innerhalb der Gruppe geht es pro Runde reihum.
export function nextTeamTurn(
  players: TeamPlayer[],
  currentPlayer: string,
  round: number
) {
  const groups = teamGroups(players);
  const current = groups.findIndex((group) =>
    group.members.some((player) => player.player_name === currentPlayer)
  );
  const next = (current + 1) % groups.length;
  const nextRound = current >= 0 && next === 0 ? round + 1 : round;
  const members = groups[next]?.members || [];

  return {
    turn_index: nextRound,
    turn_player: members[nextRound % members.length]?.player_name || "",
  };
}
