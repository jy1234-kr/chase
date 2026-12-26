/**
 * Procedural Web Audio synthesizer for Wanted Pursuit 3D.
 * Zero external audio files — every sound is synthesized in real time.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;

  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenPhase = 0;

  private heliGain: GainNode | null = null;
  private heliFilter: BiquadFilterNode | null = null;
  private heliPhase = 0;

  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private initialized = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.42;
      master.connect(ctx.destination);
      this.masterGain = master;

      // White noise buffer for impacts, screech, explosions, rotors
      const sampleRate = ctx.sampleRate;
      const noiseBuf = ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = noiseBuf;

      // Continuous engine loop
      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 300;
      const engGain = ctx.createGain();
      engGain.gain.value = 0.0;
      engFilter.connect(engGain);
      engGain.connect(master);

      const engOsc = ctx.createOscillator();
      engOsc.type = 'sawtooth';
      engOsc.frequency.value = 55;
      engOsc.connect(engFilter);
      engOsc.start();

      const engSub = ctx.createOscillator();
      engSub.type = 'triangle';
      engSub.frequency.value = 27.5;
      engSub.connect(engFilter);
      engSub.start();

      this.engineOsc = engOsc;
      this.engineSubOsc = engSub;
      this.engineGain = engGain;
      this.engineFilter = engFilter;

      // Drift tire screech loop
      const screechSrc = ctx.createBufferSource();
      screechSrc.buffer = noiseBuf;
      screechSrc.loop = true;
      const screechFilter = ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1800;
      screechFilter.Q.value = 5.5;
      const screechGain = ctx.createGain();
      screechGain.gain.value = 0;
      screechSrc.connect(screechFilter);
      screechFilter.connect(screechGain);
      screechGain.connect(master);
      screechSrc.start();
      this.screechFilter = screechFilter;
      this.screechGain = screechGain;

      // Police siren loop
      const sirenOsc = ctx.createOscillator();
      sirenOsc.type = 'triangle';
      sirenOsc.frequency.value = 650;
      const sirenGain = ctx.createGain();
      sirenGain.gain.value = 0;
      const sirenFilter = ctx.createBiquadFilter();
      sirenFilter.type = 'bandpass';
      sirenFilter.frequency.value = 950;
      sirenFilter.Q.value = 1.4;
      sirenOsc.connect(sirenFilter);
      sirenFilter.connect(sirenGain);
      sirenGain.connect(master);
      sirenOsc.start();
      this.sirenOsc = sirenOsc;
      this.sirenGain = sirenGain;

      // Helicopter rotor thump
      const heliSrc = ctx.createBufferSource();
      heliSrc.buffer = noiseBuf;
      heliSrc.loop = true;
      const heliFilter = ctx.createBiquadFilter();
      heliFilter.type = 'lowpass';
      heliFilter.frequency.value = 190;
      const heliGain = ctx.createGain();
      heliGain.gain.value = 0;
      heliSrc.connect(heliFilter);
      heliFilter.connect(heliGain);
      heliGain.connect(master);
      heliSrc.start();
      this.heliFilter = heliFilter;
      this.heliGain = heliGain;

      this.initialized = true;
    } catch {
      // AudioContext blocked or unsupported
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateContinuous(params: {
    active: boolean;
    speedRatio: number; // 0..1.4
    drifting: boolean;
    nitroActive: boolean;
    onFoot: boolean;
    nearestCopDist: number;
    hasHelicopter: boolean;
    dt: number;
  }): void {
    if (!this.initialized || !this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineGain || !this.engineFilter) {
      return;
    }
    const now = this.ctx.currentTime;

    if (!params.active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.05);
      this.sirenGain?.gain.setTargetAtTime(0, now, 0.08);
      this.heliGain?.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    // Engine pitch & volume
    if (params.onFoot) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
    } else {
      const clamped = Math.max(0, Math.min(1.6, params.speedRatio));
      const baseFreq = 52 + clamped * 115 + (params.nitroActive ? 35 : 0);
      this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
      this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime(280 + clamped * 680 + (params.nitroActive ? 450 : 0), now, 0.05);
      this.engineGain.gain.setTargetAtTime(0.08 + clamped * 0.09, now, 0.06);
    }

    // Drift tire screech
    if (this.screechGain && this.screechFilter) {
      const targetScreech = !params.onFoot && params.drifting && params.speedRatio > 0.25 ? 0.14 * Math.min(1, params.speedRatio) : 0;
      this.screechFilter.frequency.setTargetAtTime(1650 + params.speedRatio * 480, now, 0.05);
      this.screechGain.gain.setTargetAtTime(targetScreech, now, 0.04);
    }

    // Police siren based on distance
    if (this.sirenOsc && this.sirenGain) {
      this.sirenPhase += params.dt * 3.1;
      const distFactor = Math.max(0, 1 - params.nearestCopDist / 72);
      const wail = Math.sin(this.sirenPhase * Math.PI * 2) * 0.5 + 0.5;
      const freq = 620 + wail * 330;
      this.sirenOsc.frequency.setTargetAtTime(freq, now, 0.04);
      this.sirenGain.gain.setTargetAtTime(distFactor * distFactor * 0.085, now, 0.08);
    }

    // Helicopter rotor rhythmic chop
    if (this.heliGain && this.heliFilter) {
      if (params.hasHelicopter) {
        this.heliPhase += params.dt * 11.5;
        const chop = (Math.sin(this.heliPhase * Math.PI * 2) * 0.5 + 0.5);
        this.heliFilter.frequency.setTargetAtTime(120 + chop * 160, now, 0.02);
        this.heliGain.gain.setTargetAtTime(0.03 + chop * 0.12, now, 0.03);
      } else {
        this.heliGain.gain.setTargetAtTime(0, now, 0.1);
      }
    }
  }

  public playImpact(strength = 0.6): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0.15, Math.min(1.0, strength));

    // Low thud
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140 * clamped + 60, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28 * clamped, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);

    // Metallic/debris crunch
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 600 + Math.random() * 900;
    filter.Q.value = 1.2;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.2 * clamped, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.13);
  }

  public playCash(): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [880, 1174.66];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.14);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.15);
    });
  }

  public playRepair(): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.15, now + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.17);
    });
  }

  public playExplosion(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(850, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 0.7);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.55, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.78);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.45);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playDoor(): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.08);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playBusted(): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [392, 349.23, 293.66, 220].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, now + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.28);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.3);
    });
  }

  public playJump(): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playUnlockSpin(): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.2, now + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.3);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.32);
    });
  }

  public playDriftBoost(tier: 1 | 2): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Turbo whoosh
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(tier === 2 ? 900 : 650, now);
    filter.frequency.exponentialRampToValueAtTime(tier === 2 ? 3200 : 2100, now + 0.24);
    filter.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(tier === 2 ? 0.26 : 0.18, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.3);

    // Rising synth punch
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1200;
    osc.frequency.setValueAtTime(tier === 2 ? 190 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(tier === 2 ? 520 : 340, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  public playNearMiss(): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playWantedUp(): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [392, 523.25, 659.25].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1100;
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.13, now + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.22);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.24);
    });
  }

  public playStuntLand(): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);

    [659.25, 987.77].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const chime = this.ctx.createOscillator();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(freq, now + 0.04 + i * 0.055);
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.12, now + 0.04 + i * 0.055);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.04 + i * 0.055 + 0.16);
      chime.connect(cg);
      cg.connect(this.masterGain);
      chime.start(now + 0.04 + i * 0.055);
      chime.stop(now + 0.04 + i * 0.055 + 0.18);
    });
  }

  public dispose(): void {
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.initialized = false;
  }
}
