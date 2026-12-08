import { useCallback, useEffect, useRef, useState } from "react";
import type { MatchView } from "../match";

export type ConnectionStatus = "connecting" | "online" | "reconnecting" | "failed";

const RETRY_MS = 2000;
const MAX_RETRIES = 15;

function readToken(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeToken(key: string, token: string | null): void {
  try {
    if (token) window.sessionStorage.setItem(key, token);
    else window.sessionStorage.removeItem(key);
  } catch {
    // Without storage the player simply cannot resume after a page reload.
  }
}

/** Keeps one WebSocket to a room, rejoining with the private token after a dropped connection. */
export function useRoom(serverUrl: string, code: string, name: string) {
  const [view, setView] = useState<MatchView | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<WebSocket | null>(null);

  const send = useCallback((message: Record<string, unknown>) => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }, []);

  useEffect(() => {
    const tokenKey = `escape_token_${code}`;
    let retries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;

    const connect = () => {
      const socket = new WebSocket(`${serverUrl}/room/${code}`);
      socketRef.current = socket;
      socket.onopen = () => {
        const token = readToken(tokenKey);
        send(token ? { type: "rejoin", token } : { type: "join", name });
      };
      socket.onmessage = (event) => {
        const message = JSON.parse(String(event.data));
        if (message.type === "joined") writeToken(tokenKey, message.token);
        if (message.type === "state") {
          retries = 0;
          setStatus("online");
          setError(null);
          setView(message.state);
        }
        if (message.type === "error") {
          if (message.reason === "Session expired") {
            writeToken(tokenKey, null);
            send({ type: "join", name });
          } else {
            setError(message.reason);
          }
        }
      };
      socket.onclose = () => {
        if (disposed) return;
        if (retries >= MAX_RETRIES) {
          setStatus("failed");
          return;
        }
        retries += 1;
        setStatus("reconnecting");
        timer = setTimeout(connect, RETRY_MS);
      };
    };
    connect();

    return () => {
      disposed = true;
      clearTimeout(timer);
      socketRef.current?.close();
    };
  }, [serverUrl, code, name, send]);

  /** Leaving on purpose forgets the token, unlike a dropped connection. */
  const forget = useCallback(() => writeToken(`escape_token_${code}`, null), [code]);

  return { view, status, error, send, forget };
}
