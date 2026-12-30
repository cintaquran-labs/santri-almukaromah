import { VehicleId } from './types';

const BGM_URL = '/assets/aistudio/MAP-endless-hijaz-run_e3665b8f.mp3';
const BGM_VOLUME = 0.62;
const BGM_DUCK_VOLUME = 0.22;

/**
 * Background music loop (MAP-endless-hijaz-run) + Web Audio API SFX engine
 * and expressive Indonesian character SpeechSynthesis voices for Santri Al-Mukaromah.
 */
class RelaxAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private growlShaperCurve: Float32Array<ArrayBuffer> | null = null;
  private muted = false;
  private musicEnabled = true;
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmPlayPending = false;
  private bgmDuckTimer: number | null = null;
  private bgmWanted = false;
  private listenersBound = false;
  private vehicleLoopTimer: number | null = null;
  private activeVehicleLoop: VehicleId | null = null;
  private vehicleStep = 0;

  private readonly handleUserGesture = (): void => {
    this.ensureContext();
    if (this.bgmWanted && !this.muted && this.musicEnabled) {
      this.tryPlayBgm();
    }
  };

  private readonly handleVisibilityChange = (): void => {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      this.bgmAudio?.pause();
    } else if (this.bgmWanted && !this.muted && this.musicEnabled) {
      this.tryPlayBgm();
    }
  };

  private bindLifecycleListeners(): void {
    if (this.listenersBound || typeof window === 'undefined') return;
    window.addEventListener('pointerdown', this.handleUserGesture, { passive: true, capture: true });
    window.addEventListener('touchstart', this.handleUserGesture, { passive: true, capture: true });
    window.addEventListener('touchend', this.handleUserGesture, { passive: true, capture: true });
    window.addEventListener('click', this.handleUserGesture, { passive: true, capture: true });
    window.addEventListener('keydown', this.handleUserGesture, { passive: true, capture: true });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.listenersBound = true;
  }

  private unbindLifecycleListeners(): void {
    if (!this.listenersBound || typeof window === 'undefined') return;
    window.removeEventListener('pointerdown', this.handleUserGesture, true);
    window.removeEventListener('touchstart', this.handleUserGesture, true);
    window.removeEventListener('touchend', this.handleUserGesture, true);
    window.removeEventListener('click', this.handleUserGesture, true);
    window.removeEventListener('keydown', this.handleUserGesture, true);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.listenersBound = false;
  }

  private ensureBgmAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof document === 'undefined') return null;
    if (!this.bgmAudio) {
      const audio = document.createElement('audio');
      audio.hidden = true;
      audio.preload = 'auto';
      audio.loop = true;
      audio.volume = BGM_VOLUME;
      audio.muted = this.muted;
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      audio.src = BGM_URL;

      audio.addEventListener('error', () => {
        if (this.bgmAudio !== audio) return;
        this.bgmPlayPending = false;
        console.warn('BGM audio failed to load:', BGM_URL);
      });

      audio.addEventListener('canplay', () => {
        if (this.bgmAudio !== audio) return;
        if (this.bgmWanted && !this.muted && this.musicEnabled && audio.paused) {
          this.tryPlayBgm();
        }
      });

      audio.addEventListener('ended', () => {
        if (this.bgmAudio !== audio) return;
        if (this.bgmWanted && !this.muted && this.musicEnabled) {
          audio.currentTime = 0;
          this.tryPlayBgm();
        }
      });

      document.body.appendChild(audio);
      audio.load();
      this.bgmAudio = audio;
    }
    return this.bgmAudio;
  }

  private tryPlayBgm(): void {
    if (this.muted || !this.musicEnabled) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const audio = this.ensureBgmAudio();
    if (!audio) return;
    audio.loop = true;
    audio.muted = this.muted;
    if (this.bgmDuckTimer === null) {
      audio.volume = BGM_VOLUME;
    }
    if (!audio.paused || this.bgmPlayPending) return;

    this.bgmPlayPending = true;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          this.bgmPlayPending = false;
        })
        .catch((err: unknown) => {
          this.bgmPlayPending = false;
          const name = err instanceof Error ? err.name : '';
          if (name && name !== 'NotAllowedError' && name !== 'AbortError') {
            console.warn('BGM playback error:', err);
          }
        });
    } else {
      this.bgmPlayPending = false;
    }
  }

  private duckBgm(durationMs: number): void {
    if (!this.bgmAudio || this.muted || !this.musicEnabled) return;
    this.bgmAudio.volume = BGM_DUCK_VOLUME;
    if (this.bgmDuckTimer !== null) {
      window.clearTimeout(this.bgmDuckTimer);
    }
    this.bgmDuckTimer = window.setTimeout(() => {
      this.bgmDuckTimer = null;
      if (this.bgmAudio) {
        this.bgmAudio.volume = BGM_VOLUME;
      }
    }, durationMs);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Ignore autoplay restrictions until user gesture
      });
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.floor(ctx.sampleRate * 0.45);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private getGrowlCurve(): Float32Array<ArrayBuffer> {
    if (this.growlShaperCurve) return this.growlShaperCurve;
    const samples = 256;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    const k = 28; // Gritty coarse saturation for raspy Ustadz growl
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
    this.growlShaperCurve = curve;
    return curve;
  }

  public unlock(): void {
    this.ensureContext();
    this.bindLifecycleListeners();
    // Pre-warm speech synthesis voice list early on first user gesture
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
    if (!this.muted && this.musicEnabled) {
      this.startAmbientLoop();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.bindLifecycleListeners();
    if (this.bgmAudio) {
      this.bgmAudio.muted = muted;
    }
    if (muted) {
      this.stopAmbientLoop();
      this.stopVehicleLoop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } else if (this.musicEnabled) {
      this.startAmbientLoop();
    }
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.bindLifecycleListeners();
    if (!enabled) {
      this.stopAmbientLoop();
    } else if (!this.muted) {
      this.startAmbientLoop();
    }
  }

  public startAmbientLoop(): void {
    this.bgmWanted = true;
    this.bindLifecycleListeners();
    if (this.muted || !this.musicEnabled) return;
    this.tryPlayBgm();
  }

  public stopAmbientLoop(): void {
    this.bgmWanted = false;
    if (this.bgmDuckTimer !== null) {
      window.clearTimeout(this.bgmDuckTimer);
      this.bgmDuckTimer = null;
    }
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.volume = BGM_VOLUME;
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    attack = 0.008,
    endFreq?: number,
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(35, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  /**
   * Gritty, hoarse, low raspy vocal growl layer ("GRRR!") synthesized via
   * distorted low sawtooth + tremolo flutter + filtered rasp noise.
   */
  private playRaspyGrowlLayer(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.62;

    // Low chesty sawtooth growl
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(74, now + 0.25);
    osc.frequency.exponentialRampToValueAtTime(62, now + dur);

    // Sub-octave weight
    const sub = ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.setValueAtTime(58, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + dur);

    // Hoarse flutter LFO (34 Hz throat-rasp modulation)
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(0.45, now);

    // Distortion waveshaper for coarse rough texture
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.getGrowlCurve();

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(540, now);
    lowpass.Q.setValueAtTime(2.2, now);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.14, now + 0.035);
    masterGain.gain.exponentialRampToValueAtTime(0.06, now + 0.35);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    lfo.connect(lfoGain);
    lfoGain.connect(masterGain.gain);
    osc.connect(shaper);
    sub.connect(shaper);
    shaper.connect(lowpass);
    lowpass.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Raspy breath noise layer
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(920, now);
    nFilter.Q.setValueAtTime(1.4, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.055, now + 0.03);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    noise.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(ctx.destination);

    osc.start(now);
    sub.start(now);
    lfo.start(now);
    noise.start(now);

    osc.stop(now + dur + 0.03);
    sub.stop(now + dur + 0.03);
    lfo.stop(now + dur + 0.03);
    noise.stop(now + 0.45);
  }

  public playTap(): void {
    this.playTone(540, 0.07, 'sine', 0.06, 0.004, 430);
  }

  public playLane(): void {
    this.playTone(360, 0.08, 'sine', 0.052, 0.005, 470);
  }

  public playJump(): void {
    this.playTone(310, 0.16, 'sine', 0.078, 0.006, 610);
    this.playTone(465, 0.12, 'triangle', 0.038, 0.01, 720);
  }

  public playSlide(): void {
    this.playTone(380, 0.15, 'triangle', 0.062, 0.006, 165);
  }

  public playCoin(): void {
    this.playTone(659.25, 0.13, 'sine', 0.078, 0.004, 880);
    window.setTimeout(() => {
      this.playTone(1046.5, 0.16, 'sine', 0.045, 0.004);
    }, 36);
  }

  public playPowerUp(): void {
    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((f, idx) => {
      window.setTimeout(() => {
        this.playTone(f, 0.26, 'sine', 0.062, 0.01);
      }, idx * 42);
    });
  }

  public playStumble(): void {
    this.playTone(190, 0.18, 'triangle', 0.11, 0.004, 78);
  }

  public playShieldBreak(): void {
    this.playTone(620, 0.24, 'sine', 0.07, 0.005, 280);
    this.playTone(440, 0.18, 'triangle', 0.045, 0.005, 220);
  }

  public playSneakStep(): void {
    this.playTone(255, 0.065, 'sine', 0.045, 0.005, 210);
  }

  /**
   * Fierce, deep, hoarse, growling Indonesian male Ustadz voice:
   * "Hey.. kamu bolos ngaji lagi ya!!!"
   */
  public playUstadzShoutVoice(): void {
    if (this.muted) return;
    this.duckBgm(2800);
    // Play rough raspy low growl + heavy stern sting
    this.playRaspyGrowlLayer();
    this.playTone(146.83, 0.28, 'sawtooth', 0.055, 0.008, 123.47);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        // Slight delay so the growl lands right as he shouts
        window.setTimeout(() => {
          if (this.muted) return;
          const utter = new SpeechSynthesisUtterance('Hey! Kamu bolos ngaji lagi ya!');
          utter.lang = 'id-ID';
          utter.rate = 0.86; // Heavy deliberate stern cadence
          utter.pitch = 0.36; // Deepest gravelly heavy male tone supported by browser
          utter.volume = 1.0;

          const voices = window.speechSynthesis.getVoices();
          const idVoices = voices.filter(
            (v) => v.lang.toLowerCase().startsWith('id') || v.name.toLowerCase().includes('indonesia'),
          );
          const maleIdVoice =
            idVoices.find((v) => /ardi|andika|budi|male|pria|laki/i.test(v.name)) ||
            idVoices.find((v) => !/damayanti|gadis|female|wanita|perempuan/i.test(v.name)) ||
            idVoices[0];

          if (maleIdVoice) {
            utter.voice = maleIdVoice;
          }
          window.speechSynthesis.speak(utter);
        }, 120);
      } catch {
        // Fallback growl already played above
      }
    }
  }

  /**
   * Cute, playful, high-pitched soprano child voice:
   * "Aduh... tertangkap!"
   */
  public playCaughtVoice(): void {
    if (this.muted) return;
    this.duckBgm(2200);
    // Bouncy cute cartoon soprano vocal chirp
    this.playTone(783.99, 0.11, 'sine', 0.075, 0.004, 1174.66);
    window.setTimeout(() => {
      this.playTone(1046.5, 0.18, 'triangle', 0.055, 0.006, 659.25);
    }, 95);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance('Aduh... tertangkap!');
        utter.lang = 'id-ID';
        utter.rate = 1.16; // Energetic playful panic
        utter.pitch = 1.92; // Cute high soprano kid pitch
        utter.volume = 1.0;

        const voices = window.speechSynthesis.getVoices();
        const idVoices = voices.filter(
          (v) => v.lang.toLowerCase().startsWith('id') || v.name.toLowerCase().includes('indonesia'),
        );
        // Prefer bright higher-timbre Indonesian voice for childlike soprano effect
        const brightVoice =
          idVoices.find((v) => /gadis|damayanti|child|anak|female|wanita/i.test(v.name)) ||
          idVoices[0];

        if (brightVoice) {
          utter.voice = brightVoice;
        }
        window.speechSynthesis.speak(utter);
      } catch {
        // Fallback soprano chime already played above
      }
    }
  }

  public playGameOver(): void {
    const notes = [369.99, 329.63, 293.66, 220.0];
    notes.forEach((f, idx) => {
      window.setTimeout(() => {
        this.playTone(f, 0.34, 'sine', 0.06, 0.01);
      }, idx * 95);
    });
  }

  public playReward(): void {
    const notes = [440, 587.33, 739.99, 880];
    notes.forEach((f, idx) => {
      window.setTimeout(() => {
        this.playTone(f, 0.32, 'sine', 0.065, 0.008);
      }, idx * 70);
    });
  }

  private playFilteredNoise(
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    volume: number,
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    filter.Q.setValueAtTime(q, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.03, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  public playBicycleBell(): void {
    // Classic bright double "kring-kring!" metallic bell
    [0, 140].forEach((delay) => {
      window.setTimeout(() => {
        this.playTone(2120, 0.28, 'sine', 0.075, 0.003);
        this.playTone(3180, 0.2, 'sine', 0.038, 0.003);
      }, delay);
    });
  }

  public playMotorcycleRev(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.42;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(165, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(84, now + dur);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(320, now);
    lp.frequency.exponentialRampToValueAtTime(820, now + 0.16);
    lp.frequency.exponentialRampToValueAtTime(280, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  public playHorseNeigh(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.45;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(890, now + 0.1);
    osc.frequency.exponentialRampToValueAtTime(480, now + dur);

    // Classic horse whinny vibrato
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(22, now);
    lfoGain.gain.setValueAtTime(48, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + dur + 0.03);
    lfo.stop(now + dur + 0.03);

    // Follow with quick clip-clop
    window.setTimeout(() => this.playHoofbeat(true), 240);
    window.setTimeout(() => this.playHoofbeat(false), 335);
  }

  private playHoofbeat(accent: boolean): void {
    this.playFilteredNoise(0.055, 'bandpass', accent ? 880 : 1180, 420, 4.5, accent ? 0.065 : 0.048);
    this.playTone(accent ? 220 : 285, 0.05, 'triangle', accent ? 0.035 : 0.025, 0.003, 120);
  }

  public playRocketBlast(): void {
    this.playFilteredNoise(0.46, 'bandpass', 620, 2200, 1.1, 0.085);
    this.playTone(130, 0.44, 'sawtooth', 0.045, 0.02, 340);
    this.playTone(260, 0.38, 'sine', 0.045, 0.02, 580);
  }

  public playVehiclePreview(id: VehicleId): void {
    this.unlock();
    if (id === 'bicycle') this.playBicycleBell();
    else if (id === 'motorcycle') this.playMotorcycleRev();
    else if (id === 'horse') this.playHorseNeigh();
    else if (id === 'rocket') this.playRocketBlast();
    else this.playTap();
  }

  public playVehicleJump(id: VehicleId): void {
    if (id === 'bicycle') {
      this.playJump();
      this.playTone(2100, 0.14, 'sine', 0.04, 0.003);
    } else if (id === 'motorcycle') {
      this.playMotorcycleRev();
    } else if (id === 'horse') {
      this.playHorseNeigh();
    } else if (id === 'rocket') {
      this.playRocketBlast();
    } else {
      this.playJump();
    }
  }

  public startVehicleLoop(id: VehicleId): void {
    if (this.muted || id === 'foot') {
      this.stopVehicleLoop();
      return;
    }
    if (this.activeVehicleLoop === id && this.vehicleLoopTimer !== null) return;
    this.stopVehicleLoop();
    this.activeVehicleLoop = id;
    this.vehicleStep = 0;

    const intervalMs =
      id === 'horse' ? 145 : id === 'motorcycle' ? 130 : id === 'rocket' ? 180 : 210;

    this.vehicleLoopTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const step = this.vehicleStep++;
      if (id === 'bicycle') {
        // Gentle mechanical freewheel tick-tick
        this.playFilteredNoise(0.025, 'highpass', 4200, 4800, 1.5, 0.015);
      } else if (id === 'motorcycle') {
        // Soft steady cruising exhaust thrum
        this.playTone(step % 2 === 0 ? 74 : 82, 0.12, 'sawtooth', 0.024, 0.01, 68);
        this.playFilteredNoise(0.1, 'lowpass', 260, 190, 1.2, 0.014);
      } else if (id === 'horse') {
        // Authentic 3-beat gallop cadence: clip-clop-pause
        const beat = step % 3;
        if (beat === 0) this.playHoofbeat(true);
        else if (beat === 1) this.playHoofbeat(false);
      } else if (id === 'rocket') {
        // Continuous shimmering jet air rush
        this.playFilteredNoise(0.22, 'bandpass', 760, 980, 0.9, 0.028);
        this.playTone(108, 0.19, 'sine', 0.018, 0.02, 122);
      }
    }, intervalMs);
  }

  public stopVehicleLoop(): void {
    if (this.vehicleLoopTimer !== null) {
      window.clearInterval(this.vehicleLoopTimer);
      this.vehicleLoopTimer = null;
    }
    this.activeVehicleLoop = null;
  }

  public dispose(): void {
    this.stopAmbientLoop();
    this.stopVehicleLoop();
    this.unbindLifecycleListeners();
    this.bgmPlayPending = false;
    if (this.bgmAudio) {
      const audio = this.bgmAudio;
      this.bgmAudio = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audio.remove();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const soundEngine = new RelaxAudioEngine();
