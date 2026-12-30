import { VehicleKind } from './types';

/**
 * Procedural Bangladeshi city ambient soundscape for Satmatha 3D.
 * Soft warm river breeze, gentle distant rickshaw bell chimes, footsteps,
 * landmark discovery chimes, and realistic velocity-reactive vehicle engines.
 */
export class SatmathaAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientGain: GainNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private muted: boolean;
  private active = false;
  private stepAccum = 0;

  // Continuous vehicle sound graph
  private vehicleKind: VehicleKind | null = null;
  private vehiclePaused = false;
  private vehicleMaster: GainNode | null = null;
  private vehicleOsc1: OscillatorNode | null = null;
  private vehicleOsc2: OscillatorNode | null = null;
  private vehicleLfo: OscillatorNode | null = null;
  private vehicleLfoGain: GainNode | null = null;
  private vehicleNoise: AudioBufferSourceNode | null = null;
  private vehicleNoiseGain: GainNode | null = null;
  private vehicleFilter: BiquadFilterNode | null = null;
  private rickshawTickAccum = 0;
  private rickshawTickSide = false;
  private lastBrakeHissTime = -10;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(this.muted || !this.active ? 0 : 0.032, this.ctx.currentTime, 0.15);
    }
    if (this.vehicleMaster && this.ctx) {
      if (this.muted || this.vehiclePaused) {
        this.vehicleMaster.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      }
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (last + 0.03 * white) / 1.03;
      last = data[i];
      data[i] *= 2.4;
    }
    this.noiseBuffer = buf;
  }

  public setAmbientActive(active: boolean): void {
    this.active = active;
    if (!this.ctx || !this.noiseBuffer) return;

    if (active && !this.ambientSource) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;

      const gain = this.ctx.createGain();
      gain.gain.value = 0;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();

      this.ambientSource = src;
      this.ambientGain = gain;
    }

    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(this.muted || !active ? 0 : 0.032, this.ctx.currentTime, 0.25);
    }
  }

  public tickFootstep(dt: number, moving: boolean, sprinting: boolean): void {
    if (!moving || this.muted || !this.ctx || !this.noiseBuffer) {
      this.stepAccum = 0;
      return;
    }
    this.stepAccum += dt;
    const interval = sprinting ? 0.29 : 0.44;
    if (this.stepAccum >= interval) {
      this.stepAccum = 0;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 260 + Math.random() * 80;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.05, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.07);
    }
  }

  public playRickshawBell(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [1640, 2120].forEach((freq, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.07;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.04, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g);
      g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }

  public playHorn(kind: 'cng' | 'bus' | 'bike'): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = kind === 'bus' ? [185, 232] : kind === 'bike' ? [560, 740] : [420, 520];
    freqs.forEach((f) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = kind === 'bike' ? 'square' : 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = kind === 'bus' ? 750 : kind === 'bike' ? 1900 : 1400;
      osc.frequency.setValueAtTime(f, now);
      const dur = kind === 'bike' ? 0.22 : 0.34;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(kind === 'bike' ? 0.032 : 0.045, now + 0.015);
      g.gain.setValueAtTime(kind === 'bike' ? 0.032 : 0.045, now + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    });
  }

  public playEnterExit(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playHijackShout(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Shove impact thud
    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(145, now);
    thud.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    tg.gain.setValueAtTime(0.16, now);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    thud.connect(tg);
    tg.connect(this.ctx.destination);
    thud.start(now);
    thud.stop(now + 0.17);

    // Urgent two-pulse vocal distress call ("বাঁচাও! আমাকে বাঁচাও!")
    const pulses: [number, number, number][] = [
      [0.12, 420, 620],
      [0.36, 480, 690],
      [0.64, 440, 340],
    ];
    for (const [offset, fStart, fEnd] of pulses) {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(fStart, t);
      osc.frequency.exponentialRampToValueAtTime(fEnd, t + 0.18);
      filter.type = 'bandpass';
      filter.frequency.value = 920;
      filter.Q.value = 2.6;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.23);
    }
  }

  public playStar(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [659.25, 987.77].forEach((freq, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playLandmarkDiscovered(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.075;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }

  // ---------- Continuous Velocity-Reactive Vehicle Engine Synthesis ----------

  public setVehiclePaused(paused: boolean): void {
    this.vehiclePaused = paused;
    if (this.vehicleMaster && this.ctx && paused) {
      this.vehicleMaster.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  public startVehicleSound(kind: VehicleKind): void {
    this.unlock();
    this.stopVehicleSound(true);
    this.vehicleKind = kind;
    this.vehiclePaused = false;
    this.rickshawTickAccum = 0;
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    if (kind === 'rickshaw') {
      // Friendly brass rickshaw bell tap on mounting + soft rolling noise bed
      this.playRickshawBell();
      if (this.noiseBuffer) {
        const master = this.ctx.createGain();
        master.gain.setValueAtTime(0, now);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 650;
        filter.Q.value = 0.8;
        const nSrc = this.ctx.createBufferSource();
        nSrc.buffer = this.noiseBuffer;
        nSrc.loop = true;
        const nGain = this.ctx.createGain();
        nGain.gain.value = 0.25;
        nSrc.connect(nGain);
        nGain.connect(filter);
        filter.connect(master);
        master.connect(this.ctx.destination);
        nSrc.start(now);

        this.vehicleMaster = master;
        this.vehicleFilter = filter;
        this.vehicleNoise = nSrc;
        this.vehicleNoiseGain = nGain;
      }
      return;
    }

    // Motorized vehicles: bike (R15), cng, bus (Hino 1J)
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);

    const filter = this.ctx.createBiquadFilter();
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const o1Gain = this.ctx.createGain();
    const o2Gain = this.ctx.createGain();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const pulseGain = this.ctx.createGain();
    pulseGain.gain.value = 1.0;

    if (kind === 'bike') {
      // Yamaha R15 sporty revving 4-stroke buzz with punchy exhaust
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(76, now);
      osc2.type = 'square';
      osc2.frequency.setValueAtTime(151, now);
      o1Gain.gain.value = 0.65;
      o2Gain.gain.value = 0.16;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480, now);
      filter.Q.value = 2.6;
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(18, now);
      lfoGain.gain.value = 0.22;
      this.playStarterBlip(kind);
    } else if (kind === 'cng') {
      // Bangladeshi CNG auto-rickshaw iconic rhythmic "tug-tug-tug" putter!
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(56, now);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(114, now);
      o1Gain.gain.value = 0.62;
      o2Gain.gain.value = 0.48;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(540, now);
      filter.Q.value = 1.5;
      lfo.type = 'triangle';
      lfo.frequency.setValueAtTime(11.5, now);
      lfoGain.gain.value = 0.56;
      this.playStarterBlip(kind);
    } else {
      // Hino 1J intercity coach deep heavy diesel rumble + exhaust air chuff
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(42, now);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(63, now);
      o1Gain.gain.value = 0.68;
      o2Gain.gain.value = 0.52;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, now);
      filter.Q.value = 1.3;
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(8.5, now);
      lfoGain.gain.value = 0.28;
      this.playStarterBlip(kind);
    }

    osc1.connect(o1Gain);
    osc2.connect(o2Gain);
    o1Gain.connect(pulseGain);
    o2Gain.connect(pulseGain);
    lfo.connect(lfoGain);
    lfoGain.connect(pulseGain.gain);
    pulseGain.connect(filter);

    let nSrc: AudioBufferSourceNode | null = null;
    let nGain: GainNode | null = null;
    if (this.noiseBuffer) {
      nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      nSrc.loop = true;
      nGain = this.ctx.createGain();
      nGain.gain.value = kind === 'bus' ? 0.58 : kind === 'cng' ? 0.2 : 0.14;
      nSrc.connect(nGain);
      nGain.connect(filter);
      nSrc.start(now);
    }

    filter.connect(master);
    master.connect(this.ctx.destination);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);

    this.vehicleMaster = master;
    this.vehicleFilter = filter;
    this.vehicleOsc1 = osc1;
    this.vehicleOsc2 = osc2;
    this.vehicleLfo = lfo;
    this.vehicleLfoGain = lfoGain;
    this.vehicleNoise = nSrc;
    this.vehicleNoiseGain = nGain;
  }

  private playStarterBlip(kind: 'bike' | 'cng' | 'bus'): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    osc.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);

    if (kind === 'bike') {
      osc.type = 'sawtooth';
      f.frequency.value = 1350;
      osc.frequency.setValueAtTime(105, now);
      osc.frequency.exponentialRampToValueAtTime(245, now + 0.11);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.3);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.34);
    } else if (kind === 'cng') {
      osc.type = 'sawtooth';
      f.frequency.value = 900;
      osc.frequency.setValueAtTime(75, now);
      osc.frequency.exponentialRampToValueAtTime(132, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.34);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      osc.start(now);
      osc.stop(now + 0.38);
    } else {
      osc.type = 'sawtooth';
      f.frequency.value = 340;
      osc.frequency.setValueAtTime(34, now);
      osc.frequency.exponentialRampToValueAtTime(78, now + 0.22);
      osc.frequency.exponentialRampToValueAtTime(46, now + 0.52);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);
      osc.start(now);
      osc.stop(now + 0.56);
    }
  }

  public playBusBrakeHiss(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBrakeHissTime < 1.1) return;
    this.lastBrakeHissTime = now;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1850;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.36);
  }

  public updateVehicleSound(
    kind: VehicleKind,
    speedKmh: number,
    throttleActive: boolean,
    braking: boolean,
    dt: number
  ): void {
    if (this.vehicleKind !== kind) {
      this.startVehicleSound(kind);
    }
    if (!this.ctx || !this.vehicleMaster || this.muted || this.vehiclePaused) {
      if (this.vehicleMaster && this.ctx) {
        this.vehicleMaster.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
      return;
    }

    const now = this.ctx.currentTime;
    const throttleBoost = throttleActive ? 1 : 0;

    if (kind === 'rickshaw') {
      const spNorm = Math.min(1, speedKmh / 36);
      const targetVol = speedKmh > 0.8 ? 0.015 + spNorm * 0.045 : 0;
      this.vehicleMaster.gain.setTargetAtTime(targetVol, now, 0.08);
      if (this.vehicleFilter) {
        this.vehicleFilter.frequency.setTargetAtTime(480 + spNorm * 650, now, 0.08);
      }
      if (speedKmh > 1.2) {
        this.rickshawTickAccum += dt;
        const interval = Math.max(0.068, Math.min(0.32, 2.2 / (speedKmh + 5)));
        if (this.rickshawTickAccum >= interval) {
          this.rickshawTickAccum = 0;
          this.rickshawTickSide = !this.rickshawTickSide;
          // Crisp bicycle freewheel/chain tick ("tik-tik-tik"!)
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          const freq = this.rickshawTickSide ? 1850 + spNorm * 380 : 1540 + spNorm * 320;
          osc.frequency.setValueAtTime(freq, now);
          osc.frequency.exponentialRampToValueAtTime(420, now + 0.022);
          g.gain.setValueAtTime(0.018 + spNorm * 0.022, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
          osc.connect(g);
          g.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.032);
        }
      } else {
        this.rickshawTickAccum = 0;
      }
      return;
    }

    if (kind === 'bike') {
      const spNorm = Math.min(1, speedKmh / 115);
      // Dynamic motorcycle gear-feel oscillation so revving climbs naturally!
      const gearWave = spNorm > 0.15 ? (spNorm * 3.1) % 1 : spNorm;
      const baseHz = 72 + spNorm * 135 + gearWave * 28 + throttleBoost * 18;
      this.vehicleOsc1?.frequency.setTargetAtTime(baseHz, now, 0.045);
      this.vehicleOsc2?.frequency.setTargetAtTime(baseHz * 1.98, now, 0.045);
      this.vehicleLfo?.frequency.setTargetAtTime(16 + spNorm * 24 + throttleBoost * 4, now, 0.06);
      this.vehicleFilter?.frequency.setTargetAtTime(420 + spNorm * 1350 + throttleBoost * 360, now, 0.05);
      this.vehicleMaster.gain.setTargetAtTime(0.052 + spNorm * 0.062 + throttleBoost * 0.024, now, 0.05);
    } else if (kind === 'cng') {
      const spNorm = Math.min(1, speedKmh / 72);
      const baseHz = 54 + spNorm * 78 + throttleBoost * 12;
      this.vehicleOsc1?.frequency.setTargetAtTime(baseHz, now, 0.055);
      this.vehicleOsc2?.frequency.setTargetAtTime(baseHz * 2.04, now, 0.055);
      this.vehicleLfo?.frequency.setTargetAtTime(11 + spNorm * 18 + throttleBoost * 3, now, 0.06);
      this.vehicleLfoGain?.gain.setTargetAtTime(0.54 - spNorm * 0.24, now, 0.08);
      this.vehicleFilter?.frequency.setTargetAtTime(480 + spNorm * 760 + throttleBoost * 180, now, 0.06);
      this.vehicleMaster.gain.setTargetAtTime(0.058 + spNorm * 0.058 + throttleBoost * 0.02, now, 0.05);
    } else {
      // Hino 1J Bus deep diesel coach rumble
      const spNorm = Math.min(1, speedKmh / 68);
      const baseHz = 39 + spNorm * 56 + throttleBoost * 9;
      this.vehicleOsc1?.frequency.setTargetAtTime(baseHz, now, 0.09);
      this.vehicleOsc2?.frequency.setTargetAtTime(baseHz * 1.5, now, 0.09);
      this.vehicleLfo?.frequency.setTargetAtTime(8 + spNorm * 10, now, 0.09);
      this.vehicleFilter?.frequency.setTargetAtTime(220 + spNorm * 420 + throttleBoost * 110, now, 0.08);
      if (this.vehicleNoiseGain) {
        this.vehicleNoiseGain.gain.setTargetAtTime(0.45 + spNorm * 0.45 + throttleBoost * 0.15, now, 0.09);
      }
      this.vehicleMaster.gain.setTargetAtTime(0.08 + spNorm * 0.068 + throttleBoost * 0.025, now, 0.07);
      if (braking && speedKmh > 14) {
        this.playBusBrakeHiss();
      }
    }
  }

  public stopVehicleSound(silent = false): void {
    const prevKind = this.vehicleKind;
    this.vehicleKind = null;
    this.rickshawTickAccum = 0;

    if (!silent && prevKind === 'bus') {
      this.playBusBrakeHiss();
    }

    const nodes = [this.vehicleOsc1, this.vehicleOsc2, this.vehicleLfo, this.vehicleNoise];
    this.vehicleOsc1 = null;
    this.vehicleOsc2 = null;
    this.vehicleLfo = null;
    this.vehicleLfoGain = null;
    this.vehicleNoise = null;
    this.vehicleNoiseGain = null;
    this.vehicleFilter = null;

    const master = this.vehicleMaster;
    this.vehicleMaster = null;

    if (master && this.ctx) {
      const now = this.ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0, now, 0.03);
      setTimeout(() => {
        nodes.forEach((n) => {
          if (!n) return;
          try {
            n.stop();
          } catch {
            // Already stopped
          }
          n.disconnect();
        });
        master.disconnect();
      }, 110);
    }
  }

  public destroy(): void {
    this.stopVehicleSound(true);
    if (this.ambientSource) {
      try {
        this.ambientSource.stop();
      } catch {
        // Ignore already stopped
      }
      this.ambientSource.disconnect();
      this.ambientSource = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
