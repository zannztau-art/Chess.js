export type AmbientTheme = 'off' | 'lofi' | 'hall';

export interface AmbientAudioPrefs {
  theme: AmbientTheme;
  volume: number; // 0..1
  muted: boolean;
}

export const AMBIENT_PREFS_KEY = 'chess_js_ambient_audio_v1';

export const DEFAULT_AMBIENT_PREFS: AmbientAudioPrefs = {
  theme: 'off',
  volume: 0.35,
  muted: false,
};

export function sanitizeAmbientTheme(raw: unknown): AmbientTheme {
  return raw === 'lofi' || raw === 'hall' ? raw : 'off';
}

export function clampVolume(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return DEFAULT_AMBIENT_PREFS.volume;
  return Math.max(0, Math.min(1, Math.round(n * 100) / 100));
}

export function loadAmbientPrefs(): AmbientAudioPrefs {
  try {
    const raw = localStorage.getItem(AMBIENT_PREFS_KEY);
    if (!raw) return { ...DEFAULT_AMBIENT_PREFS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      theme: sanitizeAmbientTheme(parsed.theme),
      volume: clampVolume(parsed.volume),
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_AMBIENT_PREFS };
  }
}

export function saveAmbientPrefs(prefs: AmbientAudioPrefs): void {
  try {
    localStorage.setItem(
      AMBIENT_PREFS_KEY,
      JSON.stringify({
        theme: sanitizeAmbientTheme(prefs.theme),
        volume: clampVolume(prefs.volume),
        muted: Boolean(prefs.muted),
      })
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

// Frequencies in Hz for calm, copyright-free procedural synthesis
const LOFI_CHORDS: number[][] = [
  [220.0, 261.63, 329.63, 392.0], // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 392.0], // G6
  [164.81, 196.0, 246.94, 329.63], // Em7
];

const LOFI_ARP: number[] = [440, 523.25, 659.25, 587.33, 523.25, 392, 440, 329.63];

const HALL_MOTIFS: number[][] = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [293.66, 349.23, 440.0, 523.25], // Dm7
  [220.0, 261.63, 329.63, 493.88], // Am9
  [196.0, 293.66, 392.0, 440.0], // Gsus2
];

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private theme: AmbientTheme = 'off';
  private volume = DEFAULT_AMBIENT_PREFS.volume;
  private muted = false;
  private loopTimer: number | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private applyGain(rampSec = 0.25): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.theme === 'off' || this.muted ? 0.0001 : Math.max(0.0001, this.volume * 0.26);
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(target, now + rampSec);
  }

  private stopLoop(): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  private playLofiBar(): void {
    const ctx = this.ctx;
    const dest = this.masterGain;
    if (!ctx || !dest || this.theme !== 'lofi') return;

    const now = ctx.currentTime;
    const chord = LOFI_CHORDS[this.step % LOFI_CHORDS.length];

    // Warm filtered chord pad
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(640, now);
    filter.Q.setValueAtTime(0.9, now);
    filter.connect(dest);

    for (const freq of chord) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((Math.random() - 0.5) * 6, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.9);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 4.4);

      osc.connect(gain);
      gain.connect(filter);
      osc.start(now);
      osc.stop(now + 4.5);
    }

    // Soft pluck arpeggio notes
    const arpFreq = LOFI_ARP[this.step % LOFI_ARP.length];
    const arp2Freq = LOFI_ARP[(this.step + 3) % LOFI_ARP.length];
    [
      { f: arpFreq, offset: 0.6 },
      { f: arp2Freq, offset: 2.3 },
    ].forEach(({ f, offset }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + offset);
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(0.09, now + offset + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0008, now + offset + 1.8);
      osc.connect(g);
      g.connect(filter);
      osc.start(now + offset);
      osc.stop(now + offset + 1.85);
    });

    this.step += 1;
  }

  private playHallBar(): void {
    const ctx = this.ctx;
    const dest = this.masterGain;
    if (!ctx || !dest || this.theme !== 'hall') return;

    const now = ctx.currentTime;
    const motif = HALL_MOTIFS[this.step % HALL_MOTIFS.length];

    // Minimalist piano / concert-hall bell overtones
    motif.forEach((freq, idx) => {
      const startAt = now + idx * 0.95;
      const bodyOsc = ctx.createOscillator();
      const overOsc = ctx.createOscillator();
      const env = ctx.createGain();
      const overGain = ctx.createGain();
      const lp = ctx.createBiquadFilter();

      bodyOsc.type = 'sine';
      bodyOsc.frequency.setValueAtTime(freq, startAt);
      overOsc.type = 'triangle';
      overOsc.frequency.setValueAtTime(freq * 2, startAt);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, startAt);
      lp.frequency.exponentialRampToValueAtTime(520, startAt + 2.6);

      overGain.gain.setValueAtTime(0.045, startAt);
      overGain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.9);

      env.gain.setValueAtTime(0.0001, startAt);
      env.gain.linearRampToValueAtTime(0.18, startAt + 0.03);
      env.gain.exponentialRampToValueAtTime(0.0008, startAt + 3.1);

      bodyOsc.connect(lp);
      overOsc.connect(overGain);
      overGain.connect(lp);
      lp.connect(env);
      env.connect(dest);

      bodyOsc.start(startAt);
      overOsc.start(startAt);
      bodyOsc.stop(startAt + 3.2);
      overOsc.stop(startAt + 1.1);
    });

    this.step += 1;
  }

  public apply(prefs: AmbientAudioPrefs): void {
    const nextTheme = sanitizeAmbientTheme(prefs.theme);
    const nextVol = clampVolume(prefs.volume);
    const nextMuted = Boolean(prefs.muted);

    const themeChanged = nextTheme !== this.theme;
    this.theme = nextTheme;
    this.volume = nextVol;
    this.muted = nextMuted;

    if (nextTheme === 'off') {
      this.stopLoop();
      this.applyGain(0.2);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;
    this.applyGain(0.35);

    if (themeChanged || this.loopTimer === null) {
      this.stopLoop();
      this.step = 0;
      if (nextTheme === 'lofi') {
        this.playLofiBar();
        this.loopTimer = window.setInterval(() => this.playLofiBar(), 4200);
      } else {
        this.playHallBar();
        this.loopTimer = window.setInterval(() => this.playHallBar(), 4000);
      }
    }
  }

  public stop(): void {
    this.stopLoop();
    this.theme = 'off';
    this.applyGain(0.12);
  }
}

export const ambientAudio = new AmbientAudioEngine();
