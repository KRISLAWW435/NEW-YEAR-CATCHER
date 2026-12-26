export type SoundEffectKind = 'catch' | 'bonus' | 'hit' | 'end' | 'levelUp';
export type FeedbackSoundKind = 'error' | 'success';

const MUTE_KEY = 'nyc_sound_muted';

const ERROR_AUDIO_URLS = [
  '/assets/aistudio/doh_r4RZcVw_579dae6b.mp3',
  '/assets/aistudio/z_uk-proigrysha_574828a8.mp3',
  '/assets/aistudio/6_sto-k-odnomu-ne-pra_ilnyy-ot_e_b95b3e0e.mp3',
];

const SUCCESS_AUDIO_URLS = [
  '/assets/aistudio/adjara-guju_12805aa3.mp3',
  '/assets/aistudio/i-just-slap_2660dcd8.mp3',
  '/assets/aistudio/apple-pay-sound-effect-original_e355a5e6.mp3',
  '/assets/aistudio/groza-ladoney--priznanie_63cd7a96.mp3',
];

const CLICK_AUDIO_URL = '/assets/aistudio/75305337ef8f53f_e11ff4fd.mp3';

class SoundEffectsService {
  private ctx: AudioContext | null = null;
  private muted = false;
  private currentFeedbackAudio: HTMLAudioElement | null = null;
  private clickAudioTemplate: HTMLAudioElement | null = null;
  private lastPlayedIndex: Record<FeedbackSoundKind, number> = { error: -1, success: -1 };

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = window.localStorage.getItem(MUTE_KEY) === '1';
      } catch {
        this.muted = false;
      }
      if (typeof Audio !== 'undefined') {
        try {
          const tpl = new Audio(CLICK_AUDIO_URL);
          tpl.preload = 'auto';
          this.clickAudioTemplate = tpl;
        } catch {
          // ignore audio init error
        }
      }
    }
  }

  isEnabled(): boolean {
    return !this.muted;
  }

  setEnabled(enabled: boolean) {
    this.muted = !enabled;
    if (!enabled) {
      this.stopFeedback();
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUTE_KEY, enabled ? '0' : '1');
      } catch {
        // ignore storage restrictions
      }
    }
  }

  toggle(): boolean {
    const next = this.muted;
    this.setEnabled(next);
    return next;
  }

  stopFeedback() {
    if (this.currentFeedbackAudio) {
      try {
        this.currentFeedbackAudio.pause();
        this.currentFeedbackAudio.currentTime = 0;
      } catch {
        // ignore media reset error
      }
      this.currentFeedbackAudio = null;
    }
  }

  playFeedback(kind: FeedbackSoundKind) {
    if (this.muted || typeof window === 'undefined' || typeof Audio === 'undefined') return;
    const pool = kind === 'error' ? ERROR_AUDIO_URLS : SUCCESS_AUDIO_URLS;
    if (pool.length === 0) return;

    let idx = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && idx === this.lastPlayedIndex[kind]) {
      idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
    }
    this.lastPlayedIndex[kind] = idx;

    this.stopFeedback();

    try {
      const audio = new Audio(pool[idx]);
      audio.volume = 0.72;
      this.currentFeedbackAudio = audio;
      void audio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  playClick() {
    if (this.muted || typeof window === 'undefined' || typeof Audio === 'undefined') return;
    try {
      const audio = this.clickAudioTemplate
        ? (this.clickAudioTemplate.cloneNode() as HTMLAudioElement)
        : new Audio(CLICK_AUDIO_URL);
      audio.volume = 0.48;
      void audio.play().catch(() => {});
    } catch {
      // ignore playback restrictions
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  play(kind: SoundEffectKind) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    if (kind === 'catch') {
      // Crisp bright bell chime
      this.tone(ctx, 'sine', 660, 880, now, 0.11, 0.09);
      this.tone(ctx, 'triangle', 990, 1175, now + 0.05, 0.12, 0.06);
      return;
    }

    if (kind === 'bonus') {
      // Sparkly ascending winter triad
      this.tone(ctx, 'triangle', 587, 587, now, 0.11, 0.08);
      this.tone(ctx, 'triangle', 784, 784, now + 0.06, 0.12, 0.08);
      this.tone(ctx, 'sine', 1046, 1318, now + 0.12, 0.22, 0.1);
      return;
    }

    if (kind === 'hit') {
      // Soft icy thud (not harsh)
      this.tone(ctx, 'sawtooth', 195, 78, now, 0.18, 0.09);
      this.tone(ctx, 'sine', 130, 62, now + 0.02, 0.22, 0.11);
      return;
    }

    if (kind === 'end') {
      // Gentle downward finale motif
      this.tone(ctx, 'triangle', 523, 494, now, 0.16, 0.08);
      this.tone(ctx, 'triangle', 392, 349, now + 0.15, 0.2, 0.08);
      this.tone(ctx, 'sine', 294, 247, now + 0.32, 0.32, 0.09);
      return;
    }

    if (kind === 'levelUp') {
      // Celebratory 4-note ascending level-up arpeggio
      this.tone(ctx, 'triangle', 523, 523, now, 0.1, 0.09);
      this.tone(ctx, 'triangle', 659, 659, now + 0.09, 0.1, 0.09);
      this.tone(ctx, 'triangle', 784, 784, now + 0.18, 0.11, 0.1);
      this.tone(ctx, 'sine', 1046, 1318, now + 0.27, 0.28, 0.11);
    }
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    startTime: number,
    duration: number,
    peakGain: number
  ) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, startTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    } catch {
      // ignore audio scheduling issues
    }
  }
}

export const soundEffects = new SoundEffectsService();
