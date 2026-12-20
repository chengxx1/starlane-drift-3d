/**
 * Procedural Web Audio synthesizer for Starlane Drift 3D.
 * Zero external audio assets; strictly subordinate to YouTube Playables audioEnabled state.
 */

const CRYSTAL_SCALE_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

// Driving synthwave bass + arpeggio pattern (D minor / F major synthwave progression)
const BGM_BASS_HZ = [
  73.42, 73.42, 146.83, 73.42, 73.42, 73.42, 146.83, 110.0,
  58.27, 58.27, 116.54, 58.27, 65.41, 65.41, 130.81, 98.0,
];
const BGM_ARP_HZ = [
  293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 293.66, 440.0,
  233.08, 293.66, 349.23, 466.16, 261.63, 329.63, 392.0, 523.25,
];

export class SynthAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ytAudioEnabled = true;
  private bgmUserEnabled = false;
  private paused = false;
  private playingPhase = false;
  private duckLevel = 1;

  private bgmTimer: number | null = null;
  private bgmStep = 0;

  public get isYouTubeAudioEnabled(): boolean {
    return this.ytAudioEnabled;
  }

  public get isBgmUserEnabled(): boolean {
    return this.bgmUserEnabled;
  }

  public get isBgmEffectivelyPlaying(): boolean {
    return this.ytAudioEnabled && this.bgmUserEnabled && !this.paused && this.playingPhase;
  }

  private ensureContext(): AudioContext | null {
    if (!this.ytAudioEnabled || this.paused) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.65;
        this.masterGain.connect(this.ctx.destination);

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = 0.24;
        this.bgmGain.connect(this.masterGain);

        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Deterministic pseudo-random noise so it never touches Math.random
    let seed = 0x51a71a4e;
    for (let i = 0; i < length; i += 1) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 0xffffffff) * 2 - 1;
    }
    return buffer;
  }

  public unlock(): void {
    if (!this.ytAudioEnabled || this.paused) return;
    this.ensureContext();
    this.syncBgmLoop();
  }

  public setYouTubeAudioEnabled(enabled: boolean): void {
    this.ytAudioEnabled = enabled;
    if (!enabled) {
      this.stopBgmLoop();
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0, now);
      }
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else {
      if (!this.paused) {
        if (this.ctx && this.masterGain) {
          const now = this.ctx.currentTime;
          this.masterGain.gain.cancelScheduledValues(now);
          this.masterGain.gain.setValueAtTime(0.65 * this.duckLevel, now);
          if (this.ctx.state === 'suspended') {
            void this.ctx.resume().catch(() => {});
          }
        }
        this.syncBgmLoop();
      }
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.stopBgmLoop();
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0, now);
      }
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else if (this.ytAudioEnabled) {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0.65 * this.duckLevel, now);
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
      }
      this.syncBgmLoop();
    }
  }

  public setPlayingPhase(isPlaying: boolean): void {
    this.playingPhase = isPlaying;
    this.syncBgmLoop();
  }

  public setDuck(level: number): void {
    this.duckLevel = Math.max(0.25, Math.min(1, level));
    if (this.ctx && this.masterGain && this.ytAudioEnabled && !this.paused) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(0.65 * this.duckLevel, now, 0.02);
    }
  }

  /**
   * Subordinate BGM toggle: NEVER overrides YouTube Playables mute.
   */
  public toggleBgm(): boolean {
    if (!this.ytAudioEnabled) {
      this.stopBgmLoop();
      return false;
    }
    this.bgmUserEnabled = !this.bgmUserEnabled;
    if (this.bgmUserEnabled) {
      this.ensureContext();
    }
    this.syncBgmLoop();
    return this.bgmUserEnabled;
  }

  private syncBgmLoop(): void {
    if (this.isBgmEffectivelyPlaying) {
      this.startBgmLoop();
    } else {
      this.stopBgmLoop();
    }
  }

  private startBgmLoop(): void {
    if (this.bgmTimer !== null) return;
    if (!this.ctx || !this.bgmGain) {
      if (!this.ensureContext()) return;
    }
    // 122 BPM 16th/8th step = 123ms
    this.bgmTimer = window.setInterval(() => {
      this.playBgmStep();
    }, 125);
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playBgmStep(): void {
    if (!this.isBgmEffectivelyPlaying || !this.ctx || !this.bgmGain) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const idx = this.bgmStep % BGM_BASS_HZ.length;
    this.bgmStep += 1;

    // Punchy synthwave bass pulse
    const bassOsc = this.ctx.createOscillator();
    const bassFilter = this.ctx.createBiquadFilter();
    const bassGain = this.ctx.createGain();
    bassOsc.type = 'sawtooth';
    bassOsc.frequency.setValueAtTime(BGM_BASS_HZ[idx], now);

    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(520, now);
    bassFilter.frequency.exponentialRampToValueAtTime(160, now + 0.11);

    bassGain.gain.setValueAtTime(0.001, now);
    bassGain.gain.linearRampToValueAtTime(0.32, now + 0.008);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.115);

    bassOsc.connect(bassFilter).connect(bassGain).connect(this.bgmGain);
    bassOsc.start(now);
    bassOsc.stop(now + 0.12);

    // Shimmering cyber arpeggio on alternating steps
    if (idx % 2 === 0) {
      const arpOsc = this.ctx.createOscillator();
      const arpGain = this.ctx.createGain();
      arpOsc.type = 'triangle';
      arpOsc.frequency.setValueAtTime(BGM_ARP_HZ[idx], now);
      arpGain.gain.setValueAtTime(0.001, now);
      arpGain.gain.linearRampToValueAtTime(0.16, now + 0.01);
      arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      arpOsc.connect(arpGain).connect(this.bgmGain);
      arpOsc.start(now);
      arpOsc.stop(now + 0.2);
    }
  }

  public playUiClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.055);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playLaneShift(dir: -1 | 1, jitter = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const base = (dir > 0 ? 310 : 275) * (1 + jitter * 0.05);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.075);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Thruster upward sweep
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.17);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(filter).connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);

    // Plasma whoosh burst
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.14);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.13, now + 0.015);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      noise.connect(bp).connect(ng).connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.17);
    }
  }

  public playLand(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.085);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playCrystal(combo: number, jitter = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const noteIdx = Math.min(CRYSTAL_SCALE_HZ.length - 1, Math.max(0, combo - 1));
    const freq = CRYSTAL_SCALE_HZ[noteIdx] * (1 + jitter * 0.02);

    // Primary harmonic crystal tone
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    g1.gain.setValueAtTime(0.001, now);
    g1.gain.linearRampToValueAtTime(0.24, now + 0.008);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc1.connect(g1).connect(this.masterGain);
    osc1.start(now);
    osc1.stop(now + 0.23);

    // Shimmering fifth / octave overtone
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 1.5, now + 0.015);
    g2.gain.setValueAtTime(0.001, now + 0.015);
    g2.gain.linearRampToValueAtTime(0.14, now + 0.025);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc2.connect(g2).connect(this.masterGain);
    osc2.start(now + 0.015);
    osc2.stop(now + 0.27);
  }

  public playPowerup(kind: 'shield' | 'magnet'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = kind === 'shield' ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25, 880];

    notes.forEach((hz, i) => {
      const start = now + i * 0.048;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = kind === 'shield' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(hz, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.22, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(g).connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playShieldShatter(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Sub-bass shockwave thump
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(170, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.34);
    subGain.gain.setValueAtTime(0.42, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sub.connect(subGain).connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.38);

    // High crystalline shatter chimes
    const shards = [1480, 1120, 1860, 920];
    shards.forEach((hz, i) => {
      const t = now + i * 0.025;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.55, t + 0.16);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      osc.connect(g).connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.18);
    });

    // Filtered noise crash
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1600, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(hp).connect(ng).connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.25);
    }
  }

  public playCrash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Deep hull impact bass drop
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.45);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, now);
    lp.frequency.exponentialRampToValueAtTime(90, now + 0.45);
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(lp).connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.5);

    // Explosion noise roar
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const nlp = ctx.createBiquadFilter();
      nlp.type = 'lowpass';
      nlp.frequency.setValueAtTime(1800, now);
      nlp.frequency.exponentialRampToValueAtTime(180, now + 0.42);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.34, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      src.connect(nlp).connect(ng).connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.45);
    }
  }

  public playSpeedMilestone(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [440, 659.25, 880].forEach((hz, i) => {
      const start = now + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.14, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(g).connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }
}
