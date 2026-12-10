import { useSyncExternalStore } from "react";
import {
  parseAccount,
  withEscapeResult,
  withProfile,
  withSoloRun,
  type Account,
  type EscapeResult,
} from "./account";

const KEY = "chase-the-chomper.account";
let current: Account | null = null;
const listeners = new Set<() => void>();

export function getAccount(): Account {
  if (!current) {
    try {
      current = parseAccount(
        typeof localStorage === "undefined" ? null : localStorage.getItem(KEY),
      );
    } catch {
      current = parseAccount(null);
    }
  }
  return current;
}

function save(next: Account): void {
  if (next === current) return;
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // The account still works for this visit if the browser refuses to save it.
  }
  for (const listener of listeners) listener();
}

export const updateProfile = (change: Parameters<typeof withProfile>[1]) =>
  save(withProfile(getAccount(), change));
export const recordEscapeResult = (result: EscapeResult) =>
  save(withEscapeResult(getAccount(), result));
export const recordSoloRun = (score: number) => save(withSoloRun(getAccount(), score));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useAccount = (): Account => useSyncExternalStore(subscribe, getAccount, getAccount);
