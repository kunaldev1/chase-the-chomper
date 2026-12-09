import { useState } from "react";
import { EntryForm } from "./EntryForm";
import { HuntView } from "./HuntView";
import { Lobby } from "./Lobby";
import { button, panel } from "./styles";
import { useRoom } from "./useRoom";

function RoomSession({
  serverUrl,
  name,
  code,
  onLeave,
}: {
  serverUrl: string;
  name: string;
  code: string;
  onLeave: () => void;
}) {
  const { view, status, error, send, forget } = useRoom(serverUrl, code, name);
  const playing =
    view?.phase === "preparing" ||
    view?.phase === "hunting" ||
    view?.phase === "doom" ||
    view?.phase === "cutscene";
  const leave = () => {
    forget();
    onLeave();
  };

  return (
    <>
      <div className="flex w-full items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Room {code}
          {status === "reconnecting" ? " · reconnecting..." : ""}
        </span>
        <button type="button" onClick={leave} className={button}>
          Leave
        </button>
      </div>
      <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center">
        {error || status === "failed" || !view ? (
          <p role="status" className={`${panel} text-sm text-foreground`}>
            {error ??
              (status === "failed"
                ? `Cannot reach the game server at ${serverUrl}. Check that it is running (npm run server), then leave and try again.`
                : "Connecting...")}
          </p>
        ) : playing ? (
          <HuntView view={view} send={send} />
        ) : (
          <Lobby view={view} code={code} onStart={() => send({ type: "start" })} />
        )}
      </div>
    </>
  );
}

export function EscapeScreen({
  serverUrl,
  initialCode = "",
  onExit,
}: {
  serverUrl: string;
  initialCode?: string;
  onExit: () => void;
}) {
  const [session, setSession] = useState<{ name: string; code: string } | null>(null);

  return (
    <main className="fixed inset-0 flex flex-col items-center justify-center gap-2 overflow-auto bg-background p-3">
      {session ? (
        <RoomSession serverUrl={serverUrl} {...session} onLeave={() => setSession(null)} />
      ) : (
        <EntryForm
          initialCode={initialCode}
          onEnter={(name, code) => setSession({ name, code })}
          onExit={onExit}
        />
      )}
    </main>
  );
}
