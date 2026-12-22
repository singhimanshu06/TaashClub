import { useCallback, useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../store";
import type { GameState } from "../types";
import { getGameSlots } from "../games/registry";
import { getTeamsDisplay } from "../table/teams";
import GameOverCelebration from "./GameOverCelebration";
import type { CelebrationMode } from "./GameOverCelebration";

const MEDAL = ["🥇", "🥈", "🥉"];

const SELF_LOSER_QUIPS = [
  "Better luck next time — someone had to donate the points!",
  "Rough match… even the deck was laughing at you!",
  "Certified point donor of the table!",
  "At least you made everyone else look great!",
];

const TABLE_LOSER_QUIPS = [
  (name: string) => `Pour one out for ${name}`,
  (name: string) => `${name} kept the bottom of the scoreboard warm`,
  (name: string) => `${name} generously funded the table`,
];

type ViewerOutcome = "winner" | "loser" | "middle" | "tie" | "spectator";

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
  // Play the entrance animation & particle burst once when GameOver mounts;
  // do not replay if the user visits Detailed scores and clicks Back.
  const [showCelebration, setShowCelebration] = useState(true);
  const [animateEntrance, setAnimateEntrance] = useState(true);
  const handleCelebrationDone = useCallback(() => setShowCelebration(false), []);

  const standings = game.final_standings ?? [];
  const DetailedScores = getGameSlots(game.game_type).DetailedScores;

  // Team games (Twenty-Eight): score per partnership, sorted highest first.
  const teams = getTeamsDisplay(game, playerId);
  const teamRows =
    teams
      ?.map((t) => ({
        ...t,
        total: t.members.reduce((s, m) => s + m.total_score, 0) / (t.members.length || 1),
      }))
      .sort((a, b) => b.total - a.total) ?? null;

  const teamIsTie = teamRows != null && teamRows.length >= 2 && teamRows[0].total === teamRows[teamRows.length - 1].total;
  const teamWinner = teamRows && !teamIsTie ? teamRows[0] : null;
  const teamLoser = teamRows && !teamIsTie ? teamRows[teamRows.length - 1] : null;

  // Solo games (LAKDI / President): identify top and bottom scores.
  const soloTop = standings.length > 0 ? standings[0].total_score : null;
  const soloBottom = standings.length > 0 ? standings[standings.length - 1].total_score : null;
  const soloAllTied = standings.length > 1 && soloTop === soloBottom;
  const soloWinnerIds = new Set(
    !soloAllTied && soloTop !== null
      ? standings.filter((s) => s.total_score === soloTop).map((s) => s.player_id)
      : []
  );
  const soloLoserIds = new Set(
    !soloAllTied && soloBottom !== null && standings.length > 1
      ? standings.filter((s) => s.total_score === soloBottom).map((s) => s.player_id)
      : []
  );

  // Personalized outcome for the current viewer.
  let viewerOutcome: ViewerOutcome = "spectator";
  if (teamRows) {
    if (teamIsTie) {
      viewerOutcome = "tie";
    } else if (playerId) {
      if (teamWinner?.mine) viewerOutcome = "winner";
      else if (teamLoser?.mine) viewerOutcome = "loser";
      else viewerOutcome = "middle";
    }
  } else if (standings.length > 0) {
    if (soloAllTied) {
      viewerOutcome = "tie";
    } else if (playerId) {
      if (soloWinnerIds.has(playerId)) viewerOutcome = "winner";
      else if (soloLoserIds.has(playerId)) viewerOutcome = "loser";
      else viewerOutcome = "middle";
    }
  }

  // Deterministic quip index so text never jumps on re-renders.
  const loserNames = teamRows
    ? teamLoser
      ? [teamLoser.name]
      : []
    : standings.filter((s) => soloLoserIds.has(s.player_id)).map((s) => s.name);
  const loserLabel = loserNames.join(" & ");
  const seed = (game.round_history?.length ?? 0) + loserLabel.length;

  let roastText: string | null = null;
  if (viewerOutcome === "loser") {
    roastText = SELF_LOSER_QUIPS[seed % SELF_LOSER_QUIPS.length];
  } else if (loserLabel) {
    roastText = TABLE_LOSER_QUIPS[seed % TABLE_LOSER_QUIPS.length](loserLabel);
  }

  const celebrationMode: CelebrationMode =
    viewerOutcome === "loser"
      ? "loser"
      : viewerOutcome === "middle"
        ? "middle"
        : viewerOutcome === "tie"
          ? "tie"
          : "winner";

  function openDetailed() {
    setShowCelebration(false);
    setAnimateEntrance(false);
    setShowDetailed(true);
  }

  if (showDetailed && DetailedScores) {
    return <DetailedScores game={game} playerId={playerId} onBack={() => setShowDetailed(false)} />;
  }

  const modalClass = [
    "modal",
    "gameover",
    animateEntrance ? `gameover-enter gameover-${viewerOutcome}` : `gameover-${viewerOutcome}`,
  ].join(" ");

  return (
    <div className="modal-backdrop">
      {showCelebration && (
        <GameOverCelebration mode={celebrationMode} onDone={handleCelebrationDone} />
      )}
      <div className={modalClass}>
        <div className="gameover-hero">
          {viewerOutcome === "loser" ? (
            <span className="gameover-hero-icon hero-lose" aria-hidden="true">
              🤡😭
            </span>
          ) : viewerOutcome === "tie" ? (
            <span className="gameover-hero-icon hero-tie" aria-hidden="true">
              🤝
            </span>
          ) : (
            <span className="gameover-hero-icon hero-win" aria-hidden="true">
              🏆
            </span>
          )}
          <h2>
            {viewerOutcome === "winner"
              ? "Victory!"
              : viewerOutcome === "loser"
                ? "Tough Loss!"
                : "Game Over"}
          </h2>
        </div>

        {game.room_reset_at != null && <HomeResetNotice resetAt={game.room_reset_at} />}

        {teamRows ? (
          <>
            <p className={`winner-line${viewerOutcome === "winner" ? " winner-shimmer" : ""}`}>
              {teamWinner
                ? teamWinner.hasCustomName
                  ? `${teamWinner.name} wins!`
                  : `${teamWinner.name} win!`
                : "It's a tie!"}
            </p>
            <div className="scoreboard">
              <h3>Final Scoreboard</h3>
              <table className="result-table gameover-table">
                <thead>
                  <tr>
                    <th>Team</th>
                    <th>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {teamRows.map((t, idx) => {
                    const isWinner = teamWinner?.id === t.id;
                    const isLoser = teamLoser?.id === t.id;
                    const rowClass = [
                      t.mine ? "you-row" : "",
                      isWinner ? "winner-row" : "",
                      isLoser ? "loser-row" : "",
                      animateEntrance ? "score-row-enter" : "",
                    ]
                      .filter(Boolean)
                      .join(" ");
                    return (
                      <tr
                        key={t.id}
                        className={rowClass}
                        style={{ "--row-idx": idx } as CSSProperties}
                      >
                        <td>
                          <span className="team-title gameover-name-wrap">
                            {isWinner && <span className="row-badge badge-win">👑</span>}
                            {isLoser && <span className="row-badge badge-lose">🤡</span>}
                            <span>{t.name}</span>
                          </span>
                          {t.hasCustomName && <small className="team-sub">{t.memberNames}</small>}
                        </td>
                        <td className="total-score">{t.total}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <>
            {standings[0] && (
              <p className={`winner-line${viewerOutcome === "winner" ? " winner-shimmer" : ""}`}>
                {standings.length > 1 && standings[0].total_score === standings[1].total_score
                  ? "It's a tie!"
                  : `${standings[0].name} wins!`}
              </p>
            )}
            <div className="scoreboard">
              <h3>Final Scoreboard</h3>
              <table className="result-table gameover-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Player</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {standings.map((s, idx) => {
                    const isWinner = soloWinnerIds.has(s.player_id);
                    const isLoser = soloLoserIds.has(s.player_id);
                    const rowClass = [
                      s.player_id === playerId ? "you-row" : "",
                      isWinner ? "winner-row" : "",
                      isLoser ? "loser-row" : "",
                      animateEntrance ? "score-row-enter" : "",
                    ]
                      .filter(Boolean)
                      .join(" ");
                    return (
                      <tr
                        key={s.player_id}
                        className={rowClass}
                        style={{ "--row-idx": idx } as CSSProperties}
                      >
                        <td>
                          {isLoser ? (
                            <span className="row-badge badge-lose" title="Last place">
                              🤡
                            </span>
                          ) : isWinner ? (
                            <span className="row-badge badge-win">
                              {MEDAL[s.rank - 1] ?? "👑"}
                            </span>
                          ) : (
                            MEDAL[s.rank - 1] ?? s.rank
                          )}
                        </td>
                        <td>{s.name}</td>
                        <td className="total-score">{s.total_score}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {roastText && (
          <p className={`roast-banner${viewerOutcome === "loser" ? " roast-self" : ""}`}>
            <span className="roast-emoji" aria-hidden="true">
              🤡
            </span>{" "}
            {roastText}{" "}
            <span className="roast-emoji" aria-hidden="true">
              😭
            </span>
          </p>
        )}

        {DetailedScores && (
          <button className="btn-primary" onClick={openDetailed}>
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
