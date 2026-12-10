export type Action =
  | "up"
  | "down"
  | "left"
  | "right"
  | "sprint"
  | "interact"
  | "attack"
  | "burst"
  | "roar"
  | "throw"
  | "item"
  | "trap"
  | "skill"
  | "lock";

export type Bindings = Record<Action, string>;

export const ACTIONS: ReadonlyArray<{
  action: Action;
  label: string;
  who: "all" | "monster" | "survivor";
}> = [
  { action: "up", label: "Move forward", who: "all" },
  { action: "down", label: "Move back", who: "all" },
  { action: "left", label: "Move left", who: "all" },
  { action: "right", label: "Move right", who: "all" },
  { action: "sprint", label: "Sprint", who: "survivor" },
  { action: "interact", label: "Use (hold)", who: "all" },
  { action: "throw", label: "Throw stone", who: "survivor" },
  { action: "item", label: "Use adrenaline", who: "survivor" },
  { action: "skill", label: "Skill check (while repairing)", who: "survivor" },
  { action: "attack", label: "Attack", who: "monster" },
  { action: "trap", label: "Place trap", who: "monster" },
  { action: "burst", label: "Sprint burst", who: "monster" },
  { action: "roar", label: "Roar", who: "monster" },
  { action: "lock", label: "Lock mouse", who: "all" },
];

export const DEFAULT_BINDINGS: Bindings = {
  up: "KeyW",
  down: "KeyS",
  left: "KeyA",
  right: "KeyD",
  sprint: "ShiftLeft",
  interact: "KeyE",
  attack: "Space",
  burst: "KeyQ",
  roar: "KeyR",
  throw: "KeyF",
  item: "KeyG",
  trap: "KeyT",
  skill: "KeyC",
  lock: "Tab",
};

export interface Settings {
  bindings: Bindings;
  /** Mouse and touch look speed, 1 is normal. */
  sensitivity: number;
  /** Sound volume from 0 to 1. */
  volume: number;
}

export const DEFAULT_SETTINGS: Settings = {
  bindings: DEFAULT_BINDINGS,
  sensitivity: 1,
  volume: 0.8,
};

const STORAGE_KEY = "chase-the-chomper.escape-settings";
const clampNumber = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;

/** Reads saved settings, ignoring anything that looks wrong. */
export function parseSettings(raw: string | null): Settings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object") return DEFAULT_SETTINGS;
    const saved = data as Record<string, unknown>;
    const savedBindings = (saved["bindings"] ?? {}) as Record<string, unknown>;
    const bindings = { ...DEFAULT_BINDINGS };
    const used = new Set<string>();
    for (const { action } of ACTIONS) {
      const code = savedBindings[action];
      if (typeof code === "string" && code.length > 0 && code.length < 24 && !used.has(code)) {
        bindings[action] = code;
      }
      used.add(bindings[action]);
    }
    // If a saved key clashed with a default one, fall back to all defaults rather than guess.
    if (new Set(Object.values(bindings)).size !== ACTIONS.length) {
      return { ...DEFAULT_SETTINGS, bindings: DEFAULT_BINDINGS };
    }
    return {
      bindings,
      sensitivity: clampNumber(saved["sensitivity"], 0.3, 3, 1),
      volume: clampNumber(saved["volume"], 0, 1, DEFAULT_SETTINGS.volume),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Gives an action a new key. If another action had that key, the two swap. */
export function rebind(bindings: Bindings, action: Action, code: string): Bindings {
  const next = { ...bindings };
  const clash = ACTIONS.find((a) => a.action !== action && next[a.action] === code);
  if (clash) next[clash.action] = next[action];
  next[action] = code;
  return next;
}

export function keyLabel(code: string): string {
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  const names: Record<string, string> = {
    Space: "Space",
    ShiftLeft: "Left Shift",
    ShiftRight: "Right Shift",
    ControlLeft: "Left Ctrl",
    ControlRight: "Right Ctrl",
    AltLeft: "Left Alt",
    AltRight: "Right Alt",
    ArrowUp: "Up",
    ArrowDown: "Down",
    ArrowLeft: "Left",
    ArrowRight: "Right",
  };
  return names[code] ?? code;
}

function load(): Settings {
  try {
    return parseSettings(
      typeof localStorage === "undefined" ? null : localStorage.getItem(STORAGE_KEY),
    );
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let current: Settings | null = null;
const listeners = new Set<() => void>();

export function getSettings(): Settings {
  current ??= load();
  return current;
}

export function updateSettings(change: (settings: Settings) => Settings): void {
  current = change(getSettings());
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Settings still work for this visit if the browser refuses to save them.
  }
  for (const listener of listeners) listener();
}

export function subscribeSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
