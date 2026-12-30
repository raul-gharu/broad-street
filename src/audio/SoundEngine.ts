// Procedural Web Audio API dark electronic / synth soundtrack + layered martial arts & gun-fu SFX.
// Zero external audio dependencies; unlocks cleanly on first pointer/keyboard gesture.

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private musicTimer: number | null = null;
  private currentTrack: number = -1;
  private stepIndex = 0;
  private bossMode = false;
  private noiseBuffer: AudioBuffer | null = null;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.34;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.88;
      this.sfxGain.connect(this.masterGain);

      // Shared white-noise buffer for punchy percussion, gunshots, and breaking props
      const sampleRate = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sampleRate * 1.2, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.72, this.ctx.currentTime, 0.02);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setBossIntensity(active: boolean): void {
    this.bossMode = active;
  }

  public startTrack(trackIndex: 0 | 1 | 2): void {
    this.unlock();
    if (this.currentTrack === trackIndex && this.musicTimer !== null) return;
    this.stopMusic();
    this.currentTrack = trackIndex;
    this.stepIndex = 0;

    // 3 mood-matched dark electronic / synthwave progressions:
    // 0: Handsworth Park (Golden Hour warm driving analog synth, 114 BPM)
    // 1: The Bullring (Rain-Slicked Dusk moody cobalt synthwave, 122 BPM)
    // 2: Digbeth (Gritty Midnight industrial dark-electro, 130 BPM)
    const bpms = [114, 122, 130];
    const stepMs = Math.round((60000 / bpms[trackIndex]) / 4); // 16th notes

    const bassLines: number[][] = [
      // D minor golden-hour groove
      [38, 38, 0, 38, 45, 0, 41, 0, 36, 36, 0, 36, 43, 0, 41, 40],
      // C minor rain-dusk synthwave
      [36, 0, 36, 43, 36, 0, 39, 43, 34, 0, 34, 41, 32, 32, 39, 34],
      // E minor gritty midnight industrial
      [40, 40, 47, 40, 43, 40, 45, 0, 40, 40, 48, 47, 43, 42, 40, 38],
    ];
    const arpLines: number[][] = [
      [62, 0, 65, 69, 0, 65, 69, 72, 60, 0, 64, 67, 0, 69, 67, 65],
      [60, 67, 63, 70, 60, 67, 72, 70, 58, 65, 62, 68, 56, 63, 67, 62],
      [64, 0, 67, 71, 64, 72, 71, 67, 64, 0, 69, 67, 64, 62, 59, 62],
    ];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const step = this.stepIndex % 16;
      const bar = Math.floor(this.stepIndex / 16) % 4;
      this.stepIndex += 1;

      // Kick drum on 0, 4, 8, 12 (plus syncopated 14 in boss mode)
      if (step % 4 === 0 || (this.bossMode && step === 14)) {
        this.playKick(now, this.bossMode ? 0.56 : 0.44);
      }
      // Snare on 4, 12
      if (step === 4 || step === 12) {
        this.playSnare(now, 0.24);
      }
      // Crisp hi-hat on offbeats / 16ths in boss mode
      if (step % 2 === 1 || this.bossMode) {
        this.playHat(now, step % 2 === 1 ? 0.1 : 0.05);
      }
      // Driving analog bass
      const bassNote = bassLines[trackIndex][step];
      if (bassNote > 0) {
        const shift = bar === 3 ? -2 : 0;
        this.playSynthNote(now, this.midiToHz(bassNote + shift), 'sawtooth', 0.16, 0.28, trackIndex === 2 ? 780 : 620);
      }
      // Atmospheric lead arp
      const arpNote = arpLines[trackIndex][step];
      if (arpNote > 0 && (bar >= 1 || this.bossMode)) {
        const type: OscillatorType = trackIndex === 0 ? 'triangle' : 'square';
        this.playSynthNote(now, this.midiToHz(arpNote + (this.bossMode ? 12 : 0)), type, 0.11, 0.09, 1650);
      }
    }, stepMs);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.currentTrack = -1;
  }

  private midiToHz(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private playSynthNote(
    when: number,
    freq: number,
    type: OscillatorType,
    dur: number,
    vol: number,
    cutoff: number
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, cutoff * 0.35), when + dur);
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  private playKick(when: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, when);
    osc.frequency.exponentialRampToValueAtTime(36, when + 0.11);
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.14);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(when);
    osc.stop(when + 0.15);
  }

  private playSnare(when: number, vol: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450, when);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.12);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(when);
    src.stop(when + 0.13);
  }

  private playHat(when: number, vol: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, when);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.04);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(when);
    src.stop(when + 0.05);
  }

  // ---- Combat & Game SFX ----

  public playWhoosh(heavy = false): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 650 : 1200, now);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 240 : 420, now + (heavy ? 0.13 : 0.08));
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.22 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.14 : 0.09));
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.15);
  }

  public playHit(tier: 'light' | 'heavy' | 'crit'): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // Sub-bass body impact
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = tier === 'crit' ? 'sawtooth' : 'triangle';
    const startHz = tier === 'light' ? 185 : tier === 'heavy' ? 145 : 220;
    const dur = tier === 'light' ? 0.09 : tier === 'heavy' ? 0.16 : 0.22;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + dur);
    g.gain.setValueAtTime(tier === 'light' ? 0.42 : tier === 'heavy' ? 0.65 : 0.78, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);

    // Crisp slap/crack transient
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(tier === 'crit' ? 2400 : 1400, now);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(tier === 'light' ? 0.28 : 0.46, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    n.connect(f);
    f.connect(ng);
    ng.connect(this.sfxGain);
    n.start(now);
    n.stop(now + 0.085);

    if (tier === 'crit') {
      // Golden-crimson crit chime overtone
      const chime = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(920, now);
      chime.frequency.exponentialRampToValueAtTime(1480, now + 0.12);
      cg.gain.setValueAtTime(0.24, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      chime.connect(cg);
      cg.connect(this.sfxGain);
      chime.start(now);
      chime.stop(now + 0.17);
    }
  }

  public playGunshot(finisher = false): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // Tactical 9mm crack
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(finisher ? 4400 : 3400, now);
    f.frequency.exponentialRampToValueAtTime(320, now + (finisher ? 0.24 : 0.15));
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(finisher ? 0.78 : 0.58, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + (finisher ? 0.25 : 0.16));
    n.connect(f);
    f.connect(ng);
    ng.connect(this.sfxGain);
    n.start(now);
    n.stop(now + 0.26);

    // Punchy low barrel thump
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    og.gain.setValueAtTime(0.55, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playPropBreak(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(980, now);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.42, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    n.connect(f);
    f.connect(ng);
    ng.connect(this.sfxGain);
    n.start(now);
    n.stop(now + 0.2);
  }

  public playPickup(kind: 'gun' | 'health' | 'score'): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = kind === 'gun' ? [330, 440, 660] : kind === 'health' ? [523, 659, 784] : [659, 880];
    notes.forEach((hz, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = kind === 'gun' ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(hz, now + i * 0.055);
      g.gain.setValueAtTime(0.22, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.12);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(now + i * 0.055);
      o.stop(now + i * 0.055 + 0.13);
    });
  }

  public playFocusActivate(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(110, now);
    o.frequency.exponentialRampToValueAtTime(660, now + 0.36);
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.44);
  }

  public playGoPrompt(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [587, 880].forEach((hz, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(hz, now + i * 0.08);
      g.gain.setValueAtTime(0.16, now + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.14);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(now + i * 0.08);
      o.stop(now + i * 0.08 + 0.15);
    });
  }

  public playBossAlarm(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(260, now + i * 0.22);
      o.frequency.linearRampToValueAtTime(175, now + i * 0.22 + 0.18);
      g.gain.setValueAtTime(0.28, now + i * 0.22);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.22 + 0.2);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(now + i * 0.22);
      o.stop(now + i * 0.22 + 0.21);
    }
  }
}

export const soundEngine = new SoundEngine();
