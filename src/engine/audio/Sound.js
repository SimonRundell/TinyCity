/**
 * Sound.js — every sound effect is synthesised at runtime with the Web
 * Audio API. No audio files. Audio only starts after the first user
 * gesture to satisfy browser autoplay rules.
 */

export class SoundSystem {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.effects = null;
    this.ambience = null;
    this.music = null;
    this.musicEl = null;
    this.musicSource = null;
    this.musicUrl = null;
    this.musicVolume = 0.5;
    this.started = false;
    this.muted = false;
  }

  /** Call on the first user gesture (click/keydown). Safe to call repeatedly. */
  start() {
    if (this.started) return;
    this.started = true;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.7;
    this.master.connect(this.ctx.destination);
    this.effects = this.ctx.createGain();
    this.effects.gain.value = 0.8;
    this.effects.connect(this.master);
    this.ambience = this.ctx.createGain();
    this.ambience.gain.value = 0.4;
    this.ambience.connect(this.master);

    this.music = this.ctx.createGain();
    this.music.gain.value = this.musicVolume;
    this.music.connect(this.master);
    this.musicEl = new Audio();
    this.musicEl.loop = true;
    this.musicSource = this.ctx.createMediaElementSource(this.musicEl);
    this.musicSource.connect(this.music);
    if (this.musicUrl) this._playMusic();
  }

  setVolumes({ masterVolume, effectsVolume, ambienceVolume }) {
    if (!this.ctx) return;
    if (masterVolume != null) this.master.gain.value = masterVolume;
    if (effectsVolume != null) this.effects.gain.value = effectsVolume;
    if (ambienceVolume != null) this.ambience.gain.value = ambienceVolume;
  }

  /** @param {number} volume 0..1, the background music bus level */
  setMusicVolume(volume) {
    this.musicVolume = volume;
    if (this.music) this.music.gain.value = volume;
  }

  /** @param {string|null} url track file to loop, or null to stop/silence music */
  setMusicTrack(url) {
    if (this.musicUrl === url) return;
    this.musicUrl = url;
    if (!this.musicEl) return; // picked up by start() once audio is unlocked
    if (url) this._playMusic();
    else this.musicEl.pause();
  }

  _playMusic() {
    this.musicEl.src = this.musicUrl;
    this.musicEl.play().catch(() => {});
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : this.master.gain.value;
  }

  /** Plays a short synthesised tone. */
  tone({ freq = 440, duration = 0.12, type = 'sine', gain = 0.25, slideTo = null, destination }) {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    if (slideTo) osc.frequency.linearRampToValueAtTime(slideTo, this.ctx.currentTime + duration);
    g.gain.setValueAtTime(gain, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(g);
    g.connect(destination || this.effects);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  click() {
    this.tone({ freq: 600, duration: 0.05, type: 'square', gain: 0.1 });
  }

  place() {
    this.tone({ freq: 220, duration: 0.15, type: 'sine', gain: 0.25, slideTo: 330 });
  }

  roadSnap() {
    this.tone({ freq: 500, duration: 0.06, type: 'triangle', gain: 0.15, slideTo: 560 });
  }

  bulldoze() {
    this.tone({ freq: 140, duration: 0.3, type: 'sawtooth', gain: 0.2, slideTo: 60 });
  }

  /** Coin collect chime; pitch rises with the combo count. */
  coin(combo = 0) {
    const base = 660 + Math.min(combo, 8) * 40;
    this.tone({ freq: base, duration: 0.18, type: 'sine', gain: 0.28, slideTo: base * 1.5 });
  }

  error() {
    this.tone({ freq: 180, duration: 0.18, type: 'square', gain: 0.2, slideTo: 120 });
  }

  fanfare() {
    if (!this.ctx || this.muted) return;
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.tone({ freq: f, duration: 0.2, type: 'triangle', gain: 0.2 }), i * 90);
    });
  }

  /** A longer, more triumphant fanfare for paying off a loan in full. */
  loanPaidOff() {
    if (!this.ctx || this.muted) return;
    [392, 523, 659, 784, 1046, 1318].forEach((f, i) => {
      setTimeout(() => this.tone({ freq: f, duration: 0.28, type: 'triangle', gain: 0.22 }), i * 110);
    });
  }
}

export const sound = new SoundSystem();
