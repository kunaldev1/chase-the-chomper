const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

export function createRoomCode(random: () => number = Math.random): string {
  return Array.from(
    { length: CODE_LENGTH },
    () => CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)],
  ).join("");
}

export function cleanRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, CODE_LENGTH);
}

/** The public room server on Cloudflare, used by the published game unless VITE_ESCAPE_SERVER says otherwise. */
export const PUBLIC_SERVER = "https://chomper-escape.kunal-chomper.workers.dev";

/**
 * The server address comes from VITE_ESCAPE_SERVER. During development it defaults to a
 * local Wrangler server on the same machine as the page. Published builds fall back to the public server.
 */
export function resolveServerUrl(
  configured: string | undefined,
  isDevelopment: boolean,
  hostname: string,
): string | null {
  const value = configured?.trim();
  if (value) return value.replace(/^http/, "ws").replace(/\/+$/, "");
  // "localhost" can resolve to an address the local server is not listening on, so use the numeric one.
  if (isDevelopment) return `ws://${hostname === "localhost" ? "127.0.0.1" : hostname}:8787`;
  return PUBLIC_SERVER.replace(/^http/, "ws");
}

export function getServerUrl(): string | null {
  if (typeof window === "undefined") return null;
  return resolveServerUrl(
    import.meta.env["VITE_ESCAPE_SERVER"] as string | undefined,
    import.meta.env.DEV,
    window.location.hostname,
  );
}
