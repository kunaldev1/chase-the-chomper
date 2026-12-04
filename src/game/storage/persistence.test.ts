import { describe, expect, it } from "vitest";
import { PersistenceService, type StorageAdapter } from "./persistence";
import type { GameSettings } from "../sim/types";

class MemoryStorage implements StorageAdapter {
  private values = new Map<string, string>();
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

describe("settings persistence", () => {
  it("restores sound, volume, shake, and jumpscare settings after reload", () => {
    const storage = new MemoryStorage();
    const settings: GameSettings = {
      soundEnabled: false,
      volume: 0.35,
      reduceShake: true,
      reduceJumpscare: true,
    };
    new PersistenceService(storage).saveSettings(settings);

    const reloaded = new PersistenceService(storage).loadSettings();
    expect(reloaded).toEqual(settings);
  });

  it("sanitizes invalid saved values instead of breaking startup", () => {
    const storage = new MemoryStorage();
    storage.setItem("monster_chase_settings_v2", JSON.stringify({ volume: 8, reduceShake: "yes" }));
    const settings = new PersistenceService(storage).loadSettings();

    expect(settings.volume).toBe(0.75);
    expect(settings.reduceShake).toBe(false);
    expect(settings.soundEnabled).toBe(true);
  });
});
