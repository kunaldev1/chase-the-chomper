import { ESCAPE_CONFIG as C } from "../config";
import type { MatchView } from "../match";
import { panel, primaryButton } from "./styles";
import { creditOnce, getWallet } from "./wallet";

interface LobbyProps {
  view: MatchView;
  code: string;
  onStart: () => void;
}

/** Shown before the first match and again with the outcome after each one. */
export function Lobby({ view, code, onStart }: LobbyProps) {
  const finished = view.phase === "results";
  const isHost = view.hostId === view.you;
  const missing = C.MIN_PLAYERS - view.players.length;
  const me = view.players.find((p) => p.id === view.you);
  const earned = finished ? (me?.coins ?? 0) : 0;
  const wallet = finished ? creditOnce(`${code}:${view.round}`, earned) : getWallet();
  const monster = view.players.find((p) => p.role === "monster");

  return (
    <div className={`${panel} space-y-3`}>
      {finished && (
        <h2 className="font-display text-2xl font-extrabold text-foreground">
          {view.winner === "survivors" ? "SURVIVORS WIN" : "THE MONSTER WINS"}
        </h2>
      )}
      {finished && (
        <p className="text-sm text-foreground">
          You earned <strong className="text-amber-300">{earned} coins</strong> · wallet {wallet}
          {monster && monster.kills !== null && (
            <span className="block text-muted-foreground">
              {monster.name} caught {monster.kills} and trapped {monster.trapHits}
            </span>
          )}
        </p>
      )}
      <p className="text-sm text-muted-foreground">Room code. Share it with your friends:</p>
      <p className="select-all font-display text-4xl font-extrabold tracking-[0.3em] text-primary">
        {code}
      </p>
      <ul className="space-y-1 text-sm text-foreground">
        {view.players.map((p) => (
          <li key={p.id} className="flex justify-between rounded-lg border border-border px-3 py-2">
            <span>
              {p.name}
              {p.id === view.you ? " (you)" : ""}
              {p.id === view.hostId ? " · host" : ""}
            </span>
            {finished && p.role && (
              <span className="text-muted-foreground">
                {p.role === "monster" ? "monster" : p.status}
                {p.coins !== null ? ` · ${p.coins} coins` : ""}
              </span>
            )}
          </li>
        ))}
      </ul>
      {isHost ? (
        <button
          type="button"
          disabled={missing > 0}
          onClick={onStart}
          className={`${primaryButton} w-full`}
        >
          {missing > 0 ? `Waiting for ${missing} more` : finished ? "Play again" : "Start match"}
        </button>
      ) : (
        <p className="text-sm text-muted-foreground">Waiting for the host to start.</p>
      )}
    </div>
  );
}
