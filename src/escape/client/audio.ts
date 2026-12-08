const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

/** Seconds between heartbeats: calm when far away, racing when the monster is close. */
export const beatInterval = (fear: number) => 1.2 - 0.65 * clamp01(fear);

/** How loud a sound is at a distance. Zero beyond the range. */
export const hearingGain = (distance: number, range = 28) =>
  distance >= range ? 0 : (1 - distance / range) ** 2;

/** Left (-1) to right (1), for a sound at an offset from the listener who faces `yaw`. */
export function stereoPan(dx: number, dz: number, yaw: number): number {
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) return 0;
  return Math.max(-1, Math.min(1, (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / length));
}

type Effect = "door" | "chest" | "throw" | "thud";

/** Small synthesized sounds, so the game needs no audio files. */
class EscapeAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private volume = 0.8;
  private beatTimer = 0;

  /** Browsers only allow sound after a click or key press, so this is called from those. */
  unlock(): void {
    const context = this.ensure();
    if (context && context.state === "suspended") void context.resume().catch(() => undefined);
  }

  setVolume(volume: number): void {
    this.volume = clamp01(volume);
    if (this.master) this.master.gain.value = this.volume;
  }

  private ensure(): AudioContext | null {
    if (this.context) return this.context;
    if (typeof window === "undefined") return null;
    const Context =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return null;
    try {
      this.context = new Context();
    } catch {
      return null;
    }
    this.master = this.context.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.context.destination);
    const length = Math.floor(this.context.sampleRate * 0.4);
    this.noise = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return this.context;
  }

  private ready(): AudioContext | null {
    const context = this.ensure();
    return context && context.state === "running" && this.master ? context : null;
  }

  private output(context: AudioContext, pan: number): AudioNode {
    if (!this.master) throw new Error("audio not started");
    if (!context.createStereoPanner) return this.master;
    const panner = context.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.master);
    return panner;
  }

  /** One footstep: a short burst of filtered noise. Monsters are heavier and lower. */
  footstep(gain: number, pan: number, heavy: boolean): void {
    const context = this.ready();
    if (!context || !this.noise || gain <= 0.003) return;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.playbackRate.value = (heavy ? 0.6 : 0.9) + Math.random() * 0.2;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = heavy ? 260 : 520;
    const envelope = context.createGain();
    const now = context.currentTime;
    const peak = Math.min(1, gain) * (heavy ? 1.1 : 0.7);
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.linearRampToValueAtTime(peak, now + 0.006);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.2 : 0.12));
    source.connect(filter).connect(envelope).connect(this.output(context, pan));
    source.start(now, Math.random() * 0.2, 0.25);
  }

  private thump(delay: number, gain: number): void {
    const context = this.ready();
    if (!context || !this.master) return;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const start = context.currentTime + delay;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(70, start);
    oscillator.frequency.exponentialRampToValueAtTime(38, start + 0.14);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.linearRampToValueAtTime(gain, start + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
    oscillator.connect(envelope).connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + 0.25);
  }

  /** Call every frame. Plays "lub-dub" beats while `fear` is above zero. */
  heartbeat(dt: number, fear: number): void {
    if (fear <= 0.02) {
      this.beatTimer = 0;
      return;
    }
    this.beatTimer -= dt;
    if (this.beatTimer > 0) return;
    this.beatTimer = beatInterval(fear);
    const loud = 0.35 + 0.65 * clamp01(fear);
    this.thump(0, loud);
    this.thump(0.17, loud * 0.7);
  }

  /** One-off sounds for doors, chests and stones. */
  effect(kind: Effect, gain = 0.6, pan = 0): void {
    const context = this.ready();
    if (!context || !this.noise || gain <= 0.003) return;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    const now = context.currentTime;
    const shape = {
      door: { type: "lowpass", freq: 380, length: 0.35, rate: 0.5 },
      chest: { type: "bandpass", freq: 1400, length: 0.25, rate: 1.2 },
      throw: { type: "highpass", freq: 1800, length: 0.14, rate: 1.4 },
      thud: { type: "lowpass", freq: 300, length: 0.22, rate: 0.7 },
    }[kind] as { type: BiquadFilterType; freq: number; length: number; rate: number };
    filter.type = shape.type;
    filter.frequency.value = shape.freq;
    source.playbackRate.value = shape.rate;
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.linearRampToValueAtTime(Math.min(1, gain), now + 0.01);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + shape.length);
    source.connect(filter).connect(envelope).connect(this.output(context, pan));
    source.start(now, 0, shape.length + 0.05);
  }
}

export const escapeAudio = new EscapeAudio();
