import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../store";
import type { GameState } from "../types";
import { getGameSlots } from "../games/registry";
import { getTeamsDisplay } from "../table/teams";

const MEDAL = ["🥇", "🥈", "🥉"];

function HomeResetNotice({ resetAt }: { resetAt: number }) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => clearInterval(timer);
  }, []);
  const remaining = Math.max(0, Math.ceil(resetAt - now));
  return (
    <p className="modal-sub">
      {remaining > 0
        ? `HOME reopens in ${remaining}s. You’ll return to the home screen, then you can join HOME for a new game.`
        : "HOME is reopening for a new game…"}
    </p>
  );
}

export default function GameOver({ game }: { game: GameState }) {
  const { playerId, requestLeave } = useStore(
    useShallow((s) => ({ playerId: s.playerId, requestLeave: s.requestLeave }))
  );
  const [showDetailed, setShowDetailed] = useState(false);
  const standings = game.final_standings ?? [];
  const DetailedScores = getGameSlots(game.game_type).DetailedScores;

  // Team games (Twenty-Eight): score per partnership, custom name + member subtitle.
  const teams = getTeamsDisplay(game, playerId);
  const teamRows =
    teams?.map((t) => ({
      ...t,
      total: t.members.reduce((s, m) => s + m.total_score, 0) / (t.members.length || 1),
    })) ?? null;
  const teamWinner =
    teamRows && teamRows.length === 2
      ? teamRows[0].total === teamRows[1].total
        ? null
        : teamRows[0].total > teamRows[1].total
          ? teamRows[0]
          : teamRows[1]
      : null;

  if (showDetailed && DetailedScores) {
    return <DetailedScores game={game} playerId={playerId} onBack={() => setShowDetailed(false)} />;
  }

  return (
    <div className="modal-backdrop">
      <div className="modal gameover">
        <h2>🏆 Game Over</h2>
        {game.room_reset_at != null && <HomeResetNotice resetAt={game.room_reset_at} />}
        {teamRows ? (
          <>
            <p className="winner-line">
              {teamWinner
                ? teamWinner.hasCustomName
                  ? `${teamWinner.name} wins!`
                  : `${teamWinner.name} win!`
                : "It's a tie!"}
            </p>
            <div className="scoreboard">
              <h3>Final Scoreboard</h3>
              <table className="result-table">
                <thead>
                  <tr>
                    <th>Team</th>
                    <th>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {teamRows.map((t) => (
                    <tr key={t.id} className={t.mine ? "you-row" : ""}>
                      <td>
                        <span className="team-title">{t.name}</span>
                        {t.hasCustomName && <small className="team-sub">{t.memberNames}</small>}
                      </td>
                      <td className="total-score">{t.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <>
            {standings[0] && (
              <p className="winner-line">
                {standings.length > 1 && standings[0].total_score === standings[1].total_score
                  ? "It's a tie!"
                  : `${standings[0].name} wins!`}
              </p>
            )}
            <div className="scoreboard">
              <h3>Final Scoreboard</h3>
              <table className="result-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Player</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {standings.map((s) => (
                    <tr key={s.player_id} className={s.player_id === playerId ? "you-row" : ""}>
                      <td>{MEDAL[s.rank - 1] ?? s.rank}</td>
                      <td>{s.name}</td>
                      <td className="total-score">{s.total_score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {DetailedScores && (
          <button className="btn-primary" onClick={() => setShowDetailed(true)}>
            Detailed scores
          </button>
        )}
        <button className="btn-primary" onClick={requestLeave}>
          Back to Home
        </button>
      </div>
    </div>
  );
}
