import { afterEach, describe, expect, it, vi } from "vitest";
import { SoundEngine, playSimulationEvents, soundEngine } from "./sound";
import type { SimEvents } from "../sim/types";

class FakeParam {
  value = 0;
  setValueAtTime = vi.fn((value: number) => {
    this.value = value;
  });
  // A ramp is scheduled for later, so it must not overwrite the current value.
  exponentialRampToValueAtTime = vi.fn();
  setTargetAtTime = vi.fn((value: number) => {
    this.value = value;
  });
  cancelScheduledValues = vi.fn();
}

class FakeNode {
  connect = vi.fn();
  disconnect = vi.fn();
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeOscillator extends FakeNode {
  frequency = new FakeParam();
  type = "sine";
  onended: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn(() => {
    this.onended?.();
  });
}

class FakeCompressor extends FakeNode {
  threshold = new FakeParam();
  knee = new FakeParam();
  ratio = new FakeParam();
  attack = new FakeParam();
  release = new FakeParam();
}

class FakeAudioContext {
  state = "running";
  currentTime = 1;
  destination = new FakeNode();
  gains: FakeGain[] = [];
  oscillators: FakeOscillator[] = [];
  createGain(): FakeGain {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
  createOscillator(): FakeOscillator {
    const osc = new FakeOscillator();
    this.oscillators.push(osc);
    return osc;
  }
  createDynamicsCompressor(): FakeCompressor {
    return new FakeCompressor();
  }
  resume = vi.fn(async () => {
    this.state = "running";
  });
}

function installAudioContext(context: FakeAudioContext) {
  const constructor = vi.fn(function AudioContextMock() {
    return context as unknown as AudioContext;
  });
  Object.defineProperty(window, "AudioContext", {
    configurable: true,
    writable: true,
    value: constructor,
  });
  return constructor;
}

const silentEvents: SimEvents = {
  jumped: false,
  landed: false,
  slid: false,
  laneChanged: false,
  footstep: false,
  coinCollected: 0,
  powerupCollected: null,
  hitObstacle: false,
  shieldAbsorbed: false,
  captured: false,
  captureImpact: false,
  nearMiss: false,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("simulation audio events", () => {
  it("plays each emitted sound event exactly once", () => {
    const spies = {
      footstep: vi.spyOn(soundEngine, "playFootstep").mockImplementation(() => {}),
      coin: vi.spyOn(soundEngine, "playCoin").mockImplementation(() => {}),
      powerup: vi.spyOn(soundEngine, "playPowerup").mockImplementation(() => {}),
      hit: vi.spyOn(soundEngine, "playHit").mockImplementation(() => {}),
      shield: vi.spyOn(soundEngine, "playShieldAbsorb").mockImplementation(() => {}),
      roar: vi.spyOn(soundEngine, "playCaptureRoar").mockImplementation(() => {}),
      impact: vi.spyOn(soundEngine, "playCaptureImpact").mockImplementation(() => {}),
    };

    playSimulationEvents({
      ...silentEvents,
      footstep: true,
      coinCollected: 1,
      powerupCollected: "magnet",
      hitObstacle: true,
      shieldAbsorbed: true,
      captured: true,
      captureImpact: true,
    });

    for (const spy of Object.values(spies)) expect(spy).toHaveBeenCalledTimes(1);
    expect(spies.powerup).toHaveBeenCalledWith("magnet");
  });
});

describe("sound lifecycle and settings", () => {
  it("creates one context, resumes it, applies volume, and disconnects ended voices", () => {
    const context = new FakeAudioContext();
    context.state = "suspended";
    const constructor = installAudioContext(context);
    const sound = new SoundEngine();
    sound.configure({
      soundEnabled: true,
      volume: 0.4,
      reduceShake: false,
      reduceJumpscare: false,
    });
    sound.unlock();
    sound.unlock();

    expect(constructor).toHaveBeenCalledTimes(1);
    // The first unlock resumes the context; the second finds it already running.
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(context.gains[0]?.gain.value).toBe(0.4);
    sound.playFootstep();
    expect(context.oscillators).toHaveLength(1);
    expect(context.gains[1]?.disconnect).toHaveBeenCalledTimes(1);
  });

  it("respects mute, zero volume, master changes, and reduced jumpscare gain", () => {
    const context = new FakeAudioContext();
    installAudioContext(context);
    const sound = new SoundEngine();
    sound.configure({
      soundEnabled: false,
      volume: 0.75,
      reduceShake: false,
      reduceJumpscare: true,
    });
    sound.unlock();
    sound.playCaptureImpact();
    expect(context.oscillators).toHaveLength(0);

    sound.configure({ soundEnabled: true, volume: 0, reduceShake: false, reduceJumpscare: true });
    sound.playCaptureImpact();
    expect(context.oscillators).toHaveLength(0);

    sound.configure({ soundEnabled: true, volume: 0.5, reduceShake: false, reduceJumpscare: true });
    sound.playCaptureImpact();
    expect(context.oscillators).toHaveLength(1);
    expect(context.gains[0]?.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.5, 1, 0.015);
    expect(context.gains[1]?.gain.value).toBe(0.14);

    sound.configure({
      soundEnabled: false,
      volume: 0.5,
      reduceShake: false,
      reduceJumpscare: true,
    });
    expect(context.gains[0]?.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 1, 0.015);
  });

  it("resets pursuit cadence so a pause cannot trigger an immediate stale heartbeat", () => {
    const context = new FakeAudioContext();
    installAudioContext(context);
    const sound = new SoundEngine();
    sound.configure({
      soundEnabled: true,
      volume: 0.75,
      reduceShake: false,
      reduceJumpscare: false,
    });
    sound.unlock();
    sound.updatePursuitAudio(0.4, "critical", 20);
    expect(context.oscillators).toHaveLength(0);
    sound.resetPursuit();
    sound.updatePursuitAudio(0.4, "critical", 20);
    expect(context.oscillators).toHaveLength(0);
    sound.updatePursuitAudio(0.2, "critical", 20);
    expect(context.oscillators.length).toBeGreaterThan(0);
  });
});
