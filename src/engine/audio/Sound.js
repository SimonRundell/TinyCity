/**
 * Sound.js — one-shot sound effects play pre-recorded samples from
 * /public/SFX (loaded once per session into AudioBuffers and triggered
 * through the Web Audio API, so overlapping plays — e.g. a coin combo —
 * don't cut each other off). Background music is a separate looping
 * <audio> element (see setMusicTrack). Audio only starts after the first
 * user gesture to satisfy browser autoplay rules.
 */

/** Every one-shot sample, keyed by the method name that plays it. */
const SFX_FILES = {
  click: '/SFX/click.mp3',
  place: '/SFX/place.mp3',
  roadSnap: '/SFX/roadSnap.mp3',
  bulldoze: '/SFX/bulldoze.mp3',
  coin: '/SFX/coin.mp3',
  error: '/SFX/error.mp3',
  fanfare: '/SFX/fanfare.mp3',
  loanPaidOff: '/SFX/loanPaidOff.mp3',
  eviction: '/SFX/eviction.mp3',
  jamResolved: '/SFX/jamResolved.mp3',
  toast: '/SFX/toast.mp3',
  tenantMoveIn: '/SFX/tenantMoveIn.mp3',
  weeklyReport: '/SFX/weeklyReport.mp3',
  overdrawnWarning: '/SFX/overdrawnWarning.mp3',
  dialogOpen: '/SFX/dialogOpen.mp3',
  dialogClose: '/SFX/dialogClose.mp3',
};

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
    /** @type {Map<string, AudioBuffer>} */
    this.sfxBuffers = new Map();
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

    this._preloadSfx();
  }

  /** Fetches and decodes every sample in SFX_FILES; failures just leave that event silent. */
  async _preloadSfx() {
    await Promise.all(
      Object.entries(SFX_FILES).map(async ([name, url]) => {
        try {
          const res = await fetch(url);
          const arrayBuffer = await res.arrayBuffer();
          const buffer = await this.ctx.decodeAudioData(arrayBuffer);
          this.sfxBuffers.set(name, buffer);
        } catch (e) {
          // Missing/corrupt sample: that event just stays silent rather than breaking anything.
        }
      }),
    );
  }

  /** Plays a decoded sample through the effects bus. No-op if it hasn't finished loading yet. */
  _playSample(name, { gain = 1, playbackRate = 1 } = {}) {
    if (!this.ctx || this.muted) return;
    const buffer = this.sfxBuffers.get(name);
    if (!buffer) return;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = playbackRate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    source.connect(g);
    g.connect(this.effects);
    source.start();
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

  click() {
    this._playSample('click');
  }

  place() {
    this._playSample('place');
  }

  roadSnap() {
    this._playSample('roadSnap');
  }

  bulldoze() {
    this._playSample('bulldoze');
  }

  /** Coin collect chime; pitch rises with the combo count, same as the old synthesised version. */
  coin(combo = 0) {
    this._playSample('coin', { playbackRate: 1 + Math.min(combo, 8) * 0.06 });
  }

  error() {
    this._playSample('error');
  }

  fanfare() {
    this._playSample('fanfare');
  }

  /** A longer, more triumphant fanfare for paying off a loan in full. */
  loanPaidOff() {
    this._playSample('loanPaidOff');
  }

  /** A tenant is evicted, by hand or in bulk for arrears. */
  eviction() {
    this._playSample('eviction');
  }

  /** A traffic jam clears (an edge drops back under capacity). */
  jamResolved() {
    this._playSample('jamResolved');
  }

  /** Generic, quiet notification pop for an informational toast with no more specific cue. */
  toast() {
    this._playSample('toast', { gain: 0.6 });
  }

  /** A new tenant moves into a home. */
  tenantMoveIn() {
    this._playSample('tenantMoveIn');
  }

  /** The weekly report becomes available. */
  weeklyReport() {
    this._playSample('weeklyReport');
  }

  /** Cash has just gone negative. */
  overdrawnWarning() {
    this._playSample('overdrawnWarning');
  }

  /** A dialog/panel opens (Settings, Accounts, Rent Manager, Inspect, etc.). */
  dialogOpen() {
    this._playSample('dialogOpen', { gain: 0.7 });
  }

  /** A dialog/panel closes. */
  dialogClose() {
    this._playSample('dialogClose', { gain: 0.7 });
  }
}

export const sound = new SoundSystem();
