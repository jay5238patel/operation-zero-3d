/** Zero-asset Web Audio helper for short dual-tone vehicle horn and ignition clicks. */
export class VehicleAudio {
  private ctx: AudioContext | null = null;
  private lastHornAt = 0;

  public playHorn(isBike: boolean): void {
    const nowMs = performance.now();
    if (nowMs - this.lastHornAt < 240) return;
    this.lastHornAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isBike ? 0.08 : 0.1, now + 0.02);
    gain.gain.setValueAtTime(isBike ? 0.08 : 0.1, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    gain.connect(ctx.destination);

    const freqs = isBike ? [520, 650] : [360, 445];
    for (let i = 0; i < freqs.length; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freqs[i], now);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  public playIgnition(turnOn: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    if (turnOn) {
      osc.frequency.setValueAtTime(95, now);
      osc.frequency.exponentialRampToValueAtTime(165, now + 0.16);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.28);
    } else {
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (turnOn ? 0.3 : 0.18));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (turnOn ? 0.32 : 0.2));
  }

  public dispose(): void {
    if (this.ctx && typeof this.ctx.close === 'function') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }
}
