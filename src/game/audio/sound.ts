import type { GameSettings, MonsterThreat, PowerupKind } from "../sim/types";

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.75;
  private reduceJumpscare = false;
  private heartbeatAccum = 0;
  private growlAccum = 0;

  configure(settings: GameSettings): void {
    this.enabled = settings.soundEnabled;
    this.volume = settings.volume;
    this.reduceJumpscare = settings.reduceJumpscare;
  }

  unlock(): void {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
  }

  private getGain(scale = 1): GainNode | null {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return null;
    const g = this.ctx.createGain();
    g.gain.value = Math.max(0.0001, this.volume * scale);
    g.connect(this.ctx.destination);
    return g;
  }

  playJump(): void {
    const g = this.getGain(0.18);
    if (!g || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playSlide(): void {
    const g = this.getGain(0.14);
    if (!g || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playLane(): void {
    const g = this.getGain(0.09);
    if (!g || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playCoin(): void {
    const g = this.getGain(0.16);
    if (!g || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1320, now + 0.055);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playPowerup(_kind: PowerupKind): void {
    const g = this.getGain(0.22);
    if (!g || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554, 659, 880];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      osc.connect(g);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.12);
    });
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
  }

  playHit(): void {
    const g = this.getGain(0.32);
    if (!g || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playShieldAbsorb(): void {
    const g = this.getGain(0.2);
    if (!g || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playCaptureImpact(): void {
    const g = this.getGain(this.reduceJumpscare ? 0.14 : 0.34);
    if (!g || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.3);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  playCaptureRoar(): void {
    const g = this.getGain(this.reduceJumpscare ? 0.16 : 0.38);
    if (!g || !this.ctx) return;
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
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(g);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.96);
    lfo.stop(now + 0.96);
  }

  private playHeartbeat(intensity: number): void {
    const g = this.getGain(0.22 * intensity);
    if (!g || !this.ctx) return;
    const now = this.ctx.currentTime;
    for (const offset of [0, 0.14]) {
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(64, now + offset);
      osc.frequency.exponentialRampToValueAtTime(34, now + offset + 0.11);
      osc.connect(g);
      osc.start(now + offset);
      osc.stop(now + offset + 0.12);
    }
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
  }

  private playGrowl(intensity: number): void {
    const g = this.getGain(0.18 * intensity);
    if (!g || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(76 + intensity * 18, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  updatePursuitAudio(dt: number, threat: MonsterThreat, monsterDistance: number): void {
    if (!this.enabled || threat === "safe") {
      this.heartbeatAccum = 0;
      this.growlAccum = 0;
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