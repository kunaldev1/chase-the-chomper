import type { GameSettings, MonsterThreat, PowerupKind, SimEvents } from "../sim/types";

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private enabled = true;
  private volume = 0.75;
  private reduceJumpscare = false;
  private heartbeatAccum = 0;
  private growlAccum = 0;

  configure(settings: GameSettings): void {
    this.enabled = settings.soundEnabled;
    this.volume = settings.volume;
    this.reduceJumpscare = settings.reduceJumpscare;
    this.syncMasterVolume();
    if (!this.enabled) this.resetPursuit();
  }

  unlock(): void {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -8;
      this.limiter.knee.value = 8;
      this.limiter.ratio.value = 8;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.18;
      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.ctx.destination);
      this.syncMasterVolume(true);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
  }

  private syncMasterVolume(immediate = false): void {
    if (!this.ctx || !this.masterGain) return;
    const value = this.enabled ? Math.max(0, Math.min(1, this.volume)) : 0;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    if (immediate) this.masterGain.gain.value = value;
    else this.masterGain.gain.setTargetAtTime(value, now, 0.015);
  }

  private getGain(scale = 1): GainNode | null {
    if (
      !this.enabled ||
      this.volume <= 0 ||
      !this.ctx ||
      !this.masterGain ||
      this.ctx.state !== "running"
    ) {
      return null;
    }
    const gain = this.ctx.createGain();
    gain.gain.value = Math.max(0.0001, scale);
    gain.connect(this.masterGain);
    return gain;
  }

  /** Disconnects every one-shot graph after its sources end; no cleanup timers are needed. */
  private cleanupOnEnd(
    sources: AudioScheduledSourceNode[],
    gain: GainNode,
    extraNodes: AudioNode[] = [],
  ): void {
    let remaining = sources.length;
    for (const source of sources) {
      source.onended = () => {
        source.disconnect();
        remaining -= 1;
        if (remaining === 0) {
          gain.disconnect();
          for (const node of extraNodes) node.disconnect();
        }
      };
    }
  }

  resetPursuit(): void {
    this.heartbeatAccum = 0;
    this.growlAccum = 0;
  }

  playJump(): void {
    const gain = this.getGain(0.18);
    if (!gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    this.cleanupOnEnd([osc], gain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playSlide(): void {
    const gain = this.getGain(0.14);
    if (!gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    this.cleanupOnEnd([osc], gain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playLane(): void {
    const gain = this.getGain(0.09);
    if (!gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    this.cleanupOnEnd([osc], gain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playCoin(): void {
    const gain = this.getGain(0.16);
    if (!gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1320, now + 0.055);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    this.cleanupOnEnd([osc], gain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playFootstep(): void {
    const gain = this.getGain(0.085);
    if (!gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.065);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    this.cleanupOnEnd([osc], gain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playPowerup(_kind: PowerupKind): void {
    const gain = this.getGain(0.22);
    if (!gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554, 659, 880];
    const oscillators = notes.map((frequency, index) => {
      const osc = this.ctx!.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(frequency, now + index * 0.055);
      osc.connect(gain);
      return osc;
    });
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    this.cleanupOnEnd(oscillators, gain);
    oscillators.forEach((osc, index) => {
      osc.start(now + index * 0.055);
      osc.stop(now + index * 0.055 + 0.12);
    });
  }

  playHit(): void {
    const gain = this.getGain(0.32);
    if (!gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    this.cleanupOnEnd([osc], gain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playShieldAbsorb(): void {
    const gain = this.getGain(0.2);
    if (!gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    this.cleanupOnEnd([osc], gain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playCaptureImpact(): void {
    const gain = this.getGain(this.reduceJumpscare ? 0.14 : 0.34);
    if (!gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain);
    this.cleanupOnEnd([osc], gain);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  playCaptureRoar(): void {
    const gain = this.getGain(this.reduceJumpscare ? 0.16 : 0.38);
    if (!gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.85);
    lfo.frequency.value = 26;
    lfoGain.gain.value = 18;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(gain);
    this.cleanupOnEnd([osc, lfo], gain, [lfoGain]);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.96);
    lfo.stop(now + 0.96);
  }

  private playHeartbeat(intensity: number): void {
    const gain = this.getGain(0.22 * intensity);
    if (!gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const oscillators = [0, 0.14].map((offset) => {
      const osc = this.ctx!.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(64, now + offset);
      osc.frequency.exponentialRampToValueAtTime(34, now + offset + 0.11);
      osc.connect(gain);
      return osc;
    });
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    this.cleanupOnEnd(oscillators, gain);
    oscillators.forEach((osc, index) => {
      const offset = index * 0.14;
      osc.start(now + offset);
      osc.stop(now + offset + 0.12);
    });
  }

  private playGrowl(intensity: number): void {
    const gain = this.getGain(0.18 * intensity);
    if (!gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(76 + intensity * 18, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(gain);
    this.cleanupOnEnd([osc], gain);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  updatePursuitAudio(dt: number, threat: MonsterThreat, monsterDistance: number): void {
    if (!this.enabled || threat === "safe") {
      this.resetPursuit();
      return;
    }
    const intensity = threat === "critical" ? 1 : 0.55;
    const beatInterval = threat === "critical" ? 0.55 : 0.95;
    this.heartbeatAccum += dt;
    if (this.heartbeatAccum >= beatInterval) {
      this.heartbeatAccum = 0;
      this.playHeartbeat(intensity);
    }
    const growlInterval = monsterDistance < 22 ? 1.8 : 3.2;
    this.growlAccum += dt;
    if (this.growlAccum >= growlInterval) {
      this.growlAccum = 0;
      this.playGrowl(intensity);
    }
  }
}

export const soundEngine = new SoundEngine();

/** Rules emit events; this single mapping keeps audio out of the simulation. */
export function playSimulationEvents(events: SimEvents): void {
  if (events.footstep) soundEngine.playFootstep();
  if (events.coinCollected > 0) soundEngine.playCoin();
  if (events.powerupCollected) soundEngine.playPowerup(events.powerupCollected);
  if (events.hitObstacle) soundEngine.playHit();
  if (events.shieldAbsorbed) soundEngine.playShieldAbsorb();
  if (events.captured) soundEngine.playCaptureRoar();
  if (events.captureImpact) soundEngine.playCaptureImpact();
}
