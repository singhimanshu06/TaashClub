import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../store";
import type { Lobby as LobbyT } from "../types";

const VARIANT_LABEL: Record<string, string> = {
  single_run: "Single run",
  down_and_up: "Down & up",
};

const TEAM_NAME_MAX_LEN = 24;

function InviteLink({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const host = window.location.hostname;
  const isLocal = host === "localhost" || host === "127.0.0.1";
  const url = `${window.location.origin}/?room=${code}`;

  // When hosting from localhost, a localhost invite link is useless to remote
  // players — tell the host to share their public URL + the room code instead.
  if (isLocal) {
    return (
      <div className="invite">
        <span className="invite-label">Invite friends</span>
        <p className="invite-local">
          You're hosting locally. Share your public link (e.g. your{" "}
          <code>trycloudflare.com</code> URL) plus the room code{" "}
          <strong>{code}</strong> above — friends pick “Join Room” and enter it.
        </p>
      </div>
    );
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      /* clipboard may be blocked on insecure origins; the text is still selectable */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="invite">
      <span className="invite-label">Invite link</span>
      <div className="invite-row">
        <input className="invite-url" readOnly value={url} onFocus={(e) => e.target.select()} />
        <button className="copy-btn" onClick={copy}>
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
    </div>
  );
}

function TeamSelector({
  lobby,
  playerId,
  isSpectator,
  disabled,
  setPlayerTeam,
  setTeamName,
}: {
  lobby: LobbyT;
  playerId: string | null;
  isSpectator: boolean;
  disabled: boolean;
  setPlayerTeam: (targetPlayerId: string, team: number) => void;
  setTeamName: (team: number, name: string) => void;
}) {
  const numTeams = lobby.num_teams ?? 2;
  const teamSize = Math.floor(lobby.num_players / numTeams);
  const teamsMap = lobby.teams ?? {};
  const serverNames = lobby.team_names ?? {};

  const [focusedTeam, setFocusedTeam] = useState<string | null>(null);
  const [draftNames, setDraftNames] = useState<Record<string, string>>({});
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  function handleNameFocus(tid: string) {
    setFocusedTeam(tid);
    setDraftNames((prev) => ({ ...prev, [tid]: serverNames[tid] ?? "" }));
  }

  function handleNameChange(tid: string, value: string) {
    const clamped = value.slice(0, TEAM_NAME_MAX_LEN);
    setDraftNames((prev) => ({ ...prev, [tid]: clamped }));
    if (timersRef.current[tid]) clearTimeout(timersRef.current[tid]);
    timersRef.current[tid] = setTimeout(() => {
      delete timersRef.current[tid];
      setTeamName(Number(tid), clamped);
    }, 250);
  }

  function handleNameBlur(tid: string) {
    if (timersRef.current[tid]) {
      clearTimeout(timersRef.current[tid]);
      delete timersRef.current[tid];
    }
    const finalVal = (draftNames[tid] ?? serverNames[tid] ?? "").trim();
    if (finalVal !== (serverNames[tid] ?? "")) {
      setTeamName(Number(tid), finalVal);
    }
    setFocusedTeam((cur) => (cur === tid ? null : cur));
  }

  function handleClearName(tid: string) {
    if (timersRef.current[tid]) {
      clearTimeout(timersRef.current[tid]);
      delete timersRef.current[tid];
    }
    setDraftNames((prev) => ({ ...prev, [tid]: "" }));
    setTeamName(Number(tid), "");
  }

  const teamIndices = Array.from({ length: numTeams }, (_, i) => i);

  return (
    <div className="team-grid">
      {teamIndices.map((t) => {
        const tid = String(t);
        const members = lobby.players.filter((p) => String(teamsMap[p.id] ?? "0") === tid);
        const emptyCount = Math.max(0, teamSize - members.length);
        const defaultName =
          members.length === 0
            ? `Team ${t + 1} name (optional)`
            : members.length < teamSize
              ? `${members.map((m) => m.name).join(" & ")} & …`
              : members.map((m) => m.name).join(" & ");
        const inputVal = focusedTeam === tid ? (draftNames[tid] ?? "") : (serverNames[tid] ?? "");
        const countClass =
          members.length === teamSize
            ? "team-count-ok"
            : members.length > teamSize
              ? "team-count-over"
              : "";
        const otherTeam = (t + 1) % numTeams;

        return (
          <div key={tid} className={`team-col team-col-${t}`}>
            <div className="team-col-head">
              <span className={`team-badge team-badge-${t}`}>Team {t + 1}</span>
              <span className={`team-count ${countClass}`}>
                {members.length}/{teamSize}
              </span>
            </div>

            {isSpectator ? (
              <div className="team-name-readonly">{serverNames[tid] || defaultName}</div>
            ) : (
              <div className="team-name-row">
                <input
                  type="text"
                  className="team-name-input"
                  maxLength={TEAM_NAME_MAX_LEN}
                  disabled={disabled}
                  value={inputVal}
                  placeholder={defaultName}
                  aria-label={`Team ${t + 1} name`}
                  onFocus={() => handleNameFocus(tid)}
                  onChange={(e) => handleNameChange(tid, e.target.value)}
                  onBlur={() => handleNameBlur(tid)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                  }}
                />
                {inputVal.length > 0 && !disabled && (
                  <button
                    type="button"
                    className="team-name-clear"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleClearName(tid)}
                    title="Use default player names"
                    aria-label={`Reset Team ${t + 1} name to default`}
                  >
                    ×
                  </button>
                )}
              </div>
            )}

            <ul className="team-member-list">
              {members.map((p) => (
                <li key={p.id} className="team-member filled">
                  <span className="team-member-name" title={p.name}>
                    {p.name}
                    {!isSpectator && p.id === playerId && <em> (you)</em>}
                    {p.id === lobby.host_id && <span className="host-tag inline-tag">HOST</span>}
                    {p.is_bot && <span className="bot-tag inline-tag">BOT</span>}
                    {!p.is_bot && !p.connected && (
                      <span className="seat-waiting inline-waiting">reconnecting…</span>
                    )}
                  </span>
                  {!isSpectator && (
                    <button
                      type="button"
                      className="team-move-btn"
                      disabled={disabled}
                      onClick={() => setPlayerTeam(p.id, otherTeam)}
                      title={`Move ${p.name} to Team ${otherTeam + 1}`}
                      aria-label={`Move ${p.name} to Team ${otherTeam + 1}`}
                    >
                      {t === 0 ? "T2 →" : "← T1"}
                    </button>
                  )}
                </li>
              ))}
              {Array.from({ length: emptyCount }).map((_, idx) => (
                <li key={`empty-${idx}`} className="team-member empty">
                  <span className="seat-waiting">waiting…</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

export default function Lobby() {
  const {
    lobby,
    role,
    playerId,
    code,
    connected,
    leaving,
    startGame,
    addBot,
    setPlayerTeam,
    setTeamName,
  } = useStore(
    useShallow((s) => ({
      lobby: s.lobby,
      role: s.role,
      playerId: s.playerId,
      code: s.code,
      connected: s.connected,
      leaving: s.leaving,
      startGame: s.startGame,
      addBot: s.addBot,
      setPlayerTeam: s.setPlayerTeam,
      setTeamName: s.setTeamName,
    }))
  );

  if (!lobby) {
    return (
      <div className="screen center">
        <div className="spinner" /> <p>Connecting to room {code}…</p>
      </div>
    );
  }

  const isSpectator = role === "spectator";
  const isHost = !isSpectator && lobby.host_id === playerId;
  const full = lobby.players.length >= lobby.num_players;
  const hasTeams = (lobby.num_teams ?? 0) > 0;
  const numTeams = lobby.num_teams ?? 0;
  const teamSize = hasTeams ? Math.floor(lobby.num_players / numTeams) : 0;
  const teamsBalanced = !hasTeams
    ? true
    : Array.from({ length: numTeams }, (_, t) => {
        const count = lobby.players.filter(
          (p) => String(lobby.teams?.[p.id] ?? "0") === String(t)
        ).length;
        return count === teamSize;
      }).every(Boolean);
  const allConnected = lobby.players.every((p) => p.is_bot || p.connected);
  const ready = full && teamsBalanced && allConnected;
  const seats = Array.from({ length: lobby.num_players });

  return (
    <div className="screen lobby-screen">
      <div className={`lobby-card${hasTeams ? " lobby-card-teams" : ""}`}>
        <div className="room-code-badge">
          <span>Room code</span>
          <strong>{lobby.code}</strong>
        </div>
        <p className="lobby-meta">
          {lobby.game_name} · {lobby.num_players} players
          {lobby.options.variant ? ` · ${VARIANT_LABEL[lobby.options.variant as string] ?? lobby.options.variant}` : ""} ·{" "}
          <span className={connected ? "dot-ok" : "dot-bad"}>{connected ? "connected" : "offline"}</span>
          {isSpectator && <span className="spectator-label"> · watching</span>}
        </p>

        <InviteLink code={lobby.code} />

        {hasTeams ? (
          <>
            <p className="lobby-hint">
              {isSpectator
                ? `Teams (${teamSize} per team) — teammates sit opposite each other.`
                : `Pick teams (${teamSize} per team) and optionally name each team. Leave blank to use player names.`}
            </p>
            <TeamSelector
              lobby={lobby}
              playerId={playerId}
              isSpectator={isSpectator}
              disabled={leaving || !connected}
              setPlayerTeam={setPlayerTeam}
              setTeamName={setTeamName}
            />
            {full && !teamsBalanced && (
              <p className="team-balance-warn">
                Each team must have {teamSize} players before starting.
              </p>
            )}
          </>
        ) : (
          <>
            <p className="lobby-hint">Playing &amp; bidding order is shuffled randomly when the game starts, then fixed for the whole game.</p>

            <ol className="seat-list">
              {seats.map((_, i) => {
                const p = lobby.players[i];
                return (
                  <li key={i} className={p ? "seat filled" : "seat empty"}>
                    <span className="seat-num">{i + 1}</span>
                    {p ? (
                      <>
                        <span className="seat-name">
                          {p.name}
                          {!isSpectator && p.id === playerId && <em> (you)</em>}
                        </span>
                        {p.id === lobby.host_id && <span className="host-tag">HOST</span>}
                        {!p.is_bot && !p.connected && <span className="seat-waiting">reconnecting…</span>}
                      </>
                    ) : (
                      <span className="seat-waiting">waiting…</span>
                    )}
                  </li>
                );
              })}
            </ol>
          </>
        )}

        {isSpectator ? (
          <p className="waiting-text">Watching · waiting for the host to start…</p>
        ) : isHost ? (
          <>
            {!full && (
              <button className="btn-secondary" disabled={leaving || !connected} onClick={addBot}>
                + Add Bot
              </button>
            )}
            <button className="btn-primary" disabled={!ready || !connected || leaving} onClick={startGame}>
              {!full
                ? `Waiting for ${lobby.num_players - lobby.players.length} more…`
                : !teamsBalanced
                  ? `Balance teams (${teamSize} per team)`
                  : !allConnected
                    ? "Waiting for players to reconnect…"
                    : "Start Game"}
            </button>
          </>
        ) : (
          <p className="waiting-text">Waiting for the host to start…</p>
        )}
      </div>
    </div>
  );
}
