/**
 * Graphics quality for both games. "Auto" starts from a guess about the device and steps down
 * by itself when the frame rate drops. The choice is saved in this browser.
 */
import { useSyncExternalStore } from "react";

export type QualitySetting = "auto" | "low" | "medium" | "high";
export type QualityLevel = "low" | "medium" | "high";

export interface QualityProfile {
  /** Lowest and highest pixel ratio. A phone screen can have 3x, which is very costly to draw. */
  dpr: [number, number];
  antialias: boolean;
  shadows: boolean;
  shadowMap: number;
  /** Share of the grass blades and other small scenery that are drawn. */
  detail: number;
  /** How many real torch lights follow you in Escape Hunt. */
  torchLights: number;
  /** Reflections from the studio lights in the solo game. */
  environment: boolean;
}

export const PROFILES: Record<QualityLevel, QualityProfile> = {
  low: {
    dpr: [0.75, 1],
    antialias: false,
    shadows: false,
    shadowMap: 512,
    detail: 0.25,
    torchLights: 2,
    environment: false,
  },
  medium: {
    dpr: [1, 1.25],
    antialias: true,
    shadows: true,
    shadowMap: 512,
    detail: 0.6,
    torchLights: 3,
    environment: false,
  },
  high: {
    dpr: [1, 1.75],
    antialias: true,
    shadows: true,
    shadowMap: 1024,
    detail: 1,
    torchLights: 5,
    environment: true,
  },
};

const ORDER: QualityLevel[] = ["low", "medium", "high"];

export const stepDown = (level: QualityLevel): QualityLevel =>
  ORDER[Math.max(0, ORDER.indexOf(level) - 1)]!;

export interface DeviceHints {
  cores?: number;
  memoryGb?: number;
  touch?: boolean;
  smallScreen?: boolean;
}

/** A first guess for Auto: weak or small devices start lower. */
export function guessLevel(hints: DeviceHints): QualityLevel {
  const weak =
    (hints.cores !== undefined && hints.cores <= 4) ||
    (hints.memoryGb !== undefined && hints.memoryGb <= 4);
  if (weak && (hints.touch || hints.smallScreen)) return "low";
  if (weak || hints.touch || hints.smallScreen) return "medium";
  return "high";
}

function detectDevice(): DeviceHints {
  if (typeof window === "undefined" || typeof navigator === "undefined") return {};
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    cores: nav.hardwareConcurrency,
    memoryGb: nav.deviceMemory,
    touch: window.matchMedia?.("(pointer: coarse)").matches ?? false,
    smallScreen: Math.min(window.innerWidth, window.innerHeight) < 600,
  };
}

interface State {
  setting: QualitySetting;
  showFps: boolean;
  /** Auto mode's current level. It only ever goes down during a visit. */
  autoLevel: QualityLevel;
}

const KEY = "chase-the-chomper.quality";
const SETTINGS: QualitySetting[] = ["auto", "low", "medium", "high"];

export function parseQuality(raw: string | null): { setting: QualitySetting; showFps: boolean } {
  try {
    const data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    const setting = SETTINGS.includes(data["setting"] as QualitySetting)
      ? (data["setting"] as QualitySetting)
      : "auto";
    return { setting, showFps: data["showFps"] === true };
  } catch {
    return { setting: "auto", showFps: false };
  }
}

let state: State | null = null;
const listeners = new Set<() => void>();

function read(): State {
  if (!state) {
    let raw: string | null = null;
    try {
      raw = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
    } catch {
      raw = null;
    }
    state = { ...parseQuality(raw), autoLevel: guessLevel(detectDevice()) };
  }
  return state;
}

function write(next: State): void {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify({ setting: next.setting, showFps: next.showFps }));
  } catch {
    // Not being able to save only means the choice is forgotten next visit.
  }
  for (const listener of listeners) listener();
}

export const setQuality = (setting: QualitySetting) => write({ ...read(), setting });
export const setShowFps = (showFps: boolean) => write({ ...read(), showFps });

/** Called when the frame rate is poor. Only has an effect in Auto mode. */
export function reportSlow(): void {
  const current = read();
  if (current.setting !== "auto") return;
  const lower = stepDown(current.autoLevel);
  if (lower !== current.autoLevel) write({ ...current, autoLevel: lower });
}

export const levelOf = (s: State): QualityLevel => (s.setting === "auto" ? s.autoLevel : s.setting);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useQuality() {
  const s = useSyncExternalStore(subscribe, read, read);
  const level = levelOf(s);
  return { setting: s.setting, showFps: s.showFps, level, profile: PROFILES[level] };
}
