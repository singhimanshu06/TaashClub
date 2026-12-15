import type { GameState, StatePlayer } from "../types";

export interface TeamDisplay {
  id: string;
  /** Custom team name if set, otherwise "Player 1 & Player 2". */
  name: string;
  /** Always "Player 1 & Player 2" (in seat order). */
  memberNames: string;
  /** True when a custom name distinct from memberNames is configured. */
  hasCustomName: boolean;
  members: StatePlayer[];
  mine: boolean;
}

/**
 * Resolve sorted team metadata for team-based games (e.g. Twenty-Eight).
 * Returns null if the current game does not define teams.
 */
export function getTeamsDisplay(game: GameState, playerId: string | null): TeamDisplay[] | null {
  const teamsMap = game.teams;
  if (!teamsMap) return null;
  const teamIds = [...new Set(Object.values(teamsMap).map(String))].sort();
  return teamIds.map((id) => {
    const members = game.players
      .filter((p) => String(teamsMap[p.id]) === id)
      .sort((a, b) => a.seat - b.seat);
    const memberNames = members.map((m) => m.name).join(" & ");
    const resolved = (game.team_names?.[id] ?? "").trim();
    const name = resolved || memberNames;
    return {
      id,
      name,
      memberNames,
      hasCustomName: name !== memberNames,
      members,
      mine: playerId != null && members.some((m) => m.id === playerId),
    };
  });
}
