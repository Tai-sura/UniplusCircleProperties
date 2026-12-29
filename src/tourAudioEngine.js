/**
 * Uni+ Circle Universe — Audio-Master & blob: Preloading Engine
 * Implements the Uni+ Three-Clock Contract:
 *  - State machine: IDLE -> LOADING -> READY -> PLAYING -> PAUSED / BUFFERING / SEEKING -> COMPLETED / ERROR
 *  - Preloads MP3s via fetch() -> URL.createObjectURL(blob) so seeking never stalls on HTTP 200 hosts
 *  - Tracks full tuple { stationIdx, lang, src } to guarantee cross-station & language swaps load cleanly
 *  - Guards seek with loadedmetadata to prevent 0:00 flash
 *  - Exposes waitFrozen while LOADING / BUFFERING / SEEKING so visual animations never drift ahead of narration
 */

export const AUDIO_STATES = Object.freeze({
  IDLE: 'IDLE',
  LOADING: 'LOADING',
  READY: 'READY',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  BUFFERING: 'BUFFERING',
  SEEKING: 'SEEKING',
  COMPLETED: 'COMPLETED',
  ERROR: 'ERROR',
});

export class TourAudioEngine {
  constructor() {
    this.state = AUDIO_STATES.IDLE;
    this.audio = null;
    this.blobCache = new Map();
    this.pendingFetches = new Map();
    this.byKey = new Map();
    this.manifestLoaded = false;
    this.tourAudioMeta = { stationIdx: -1, lang: 'zh-HK', src: null };
    this.playbackRate = 1;
    this.waitFrozen = false;
    this.loadNonce = 0;
    this.autoplayBlocked = false;
    this.lastError = null;
    this._blobFallbackUsed = new Set();
    this._lastRequestedStartSec = 0;
    this._boundEnded = null;
    this._boundWaiting = null;
    this._boundPlaying = null;
    this._boundError = null;
    this._onEnded = null;
    this._onStateChange = null;
    this._onAutoplayBlocked = null;
  }

  _setState(next) {
    this.state = next;
    this.waitFrozen =
      next === AUDIO_STATES.LOADING ||
      next === AUDIO_STATES.BUFFERING ||
      next === AUDIO_STATES.SEEKING;
    if (typeof this._onStateChange === 'function') this._onStateChange(next);
  }

  setCallbacks({ onEnded, onStateChange, onAutoplayBlocked } = {}) {
    if (onEnded) this._onEnded = onEnded;
    if (onStateChange) this._onStateChange = onStateChange;
    if (onAutoplayBlocked) this._onAutoplayBlocked = onAutoplayBlocked;
  }

  async loadManifest(url = './audio/manifest.json') {
    try {
      const resp = await fetch(url);
      if (!resp.ok) return null;
      const data = await resp.json();
      if (!data || !Array.isArray(data.tracks)) return null;
      this.byKey.clear();
      for (const item of data.tracks) {
        if (!item || !item.track || item.sceneIdx === undefined) continue;
        this.byKey.set(`${item.track}:${item.sceneIdx}`, item);
      }
      this.manifestLoaded = this.byKey.size > 0;
      return data;
    } catch {
      return null;
    }
  }

  getTrackEntry(lang, stationIdx) {
    const group = lang === 'en' ? 'tour_en' : 'tour_zh';
    return this.byKey.get(`${group}:${stationIdx}`) || null;
  }

  setPlaybackRate(rate) {
    const clean = Math.max(0.5, Math.min(2, Number(rate) || 1));
    this.playbackRate = clean;
    if (this.audio) {
      try {
        this.audio.playbackRate = clean;
      } catch {
        // Ignore rate update failure on unready media elements
      }
    }
    return clean;
  }

  async preloadAudio(src) {
    if (!src) return null;
    if (this.blobCache.has(src)) return this.blobCache.get(src);
    if (this.pendingFetches.has(src)) return this.pendingFetches.get(src);

    const p = (async () => {
      try {
        const resp = await fetch(src);
        if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${src}`);
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        this.blobCache.set(src, url);
        return url;
      } finally {
        this.pendingFetches.delete(src);
      }
    })();
    this.pendingFetches.set(src, p);
    return p;
  }

  preloadStation(lang, stationIdx) {
    const entry = this.getTrackEntry(lang, stationIdx);
    if (!entry || !entry.outFile) return;
    const src = `./${entry.outFile}`;
    if (this._blobFallbackUsed.has(src)) return;
    this.preloadAudio(src).catch(() => {});
  }

  _ensureAudioElement() {
    if (this.audio) return this.audio;
    const el = new Audio();
    el.preload = 'auto';
    el.playsInline = true;
    this._boundEnded = () => {
      if (this.state === AUDIO_STATES.IDLE) return;
      this._setState(AUDIO_STATES.COMPLETED);
      if (typeof this._onEnded === 'function') this._onEnded(this.tourAudioMeta.stationIdx);
    };
    this._boundWaiting = () => {
      if (this.state === AUDIO_STATES.PLAYING) this._setState(AUDIO_STATES.BUFFERING);
    };
    this._boundPlaying = () => {
      this.autoplayBlocked = false;
      if (this.state !== AUDIO_STATES.IDLE && this.state !== AUDIO_STATES.PAUSED) {
        this._setState(AUDIO_STATES.PLAYING);
      }
    };
    this._boundError = () => {
      if (el.error && el.error.code === 1) return; // Ignore benign MEDIA_ERR_ABORTED on rapid pause/seek
      const currentSrc = el.currentSrc || el.src || '';
      const metaSrc = this.tourAudioMeta.src;
      if (
        el.error &&
        el.error.code === 4 &&
        metaSrc &&
        currentSrc.startsWith('blob:') &&
        !this._blobFallbackUsed.has(metaSrc)
      ) {
        this._blobFallbackUsed.add(metaSrc);
        const resumePlay =
          this.state === AUDIO_STATES.PLAYING ||
          this.state === AUDIO_STATES.LOADING ||
          this.state === AUDIO_STATES.BUFFERING;
        const targetSec =
          el.readyState >= 1 && Number.isFinite(el.currentTime)
            ? el.currentTime
            : this._lastRequestedStartSec || 0;
        const retryNonce = ++this.loadNonce;
        this.lastError = null;
        el.src = metaSrc;
        el.playbackRate = this.playbackRate;
        this._seekAndMaybePlay(targetSec, resumePlay, retryNonce);
        return;
      }
      this.lastError = el.error ? `media-error-${el.error.code}` : 'media-error';
      this._setState(AUDIO_STATES.ERROR);
    };
    el.addEventListener('ended', this._boundEnded);
    el.addEventListener('waiting', this._boundWaiting);
    el.addEventListener('playing', this._boundPlaying);
    el.addEventListener('error', this._boundError);
    this.audio = el;
    return el;
  }

  async playStation({ stationIdx, lang = 'zh-HK', startSec = 0, autoPlay = true } = {}) {
    const entry = this.getTrackEntry(lang, stationIdx);
    if (!entry || !entry.outFile) {
      this.lastError = 'missing-track';
      this._setState(AUDIO_STATES.ERROR);
      return false;
    }

    const src = `./${entry.outFile}`;
    const myNonce = ++this.loadNonce;
    const sameTuple =
      this.tourAudioMeta.stationIdx === stationIdx &&
      this.tourAudioMeta.lang === lang &&
      this.tourAudioMeta.src === src &&
      this.audio &&
      Boolean(this.audio.src);

    if (sameTuple) {
      return this._seekAndMaybePlay(startSec, autoPlay, myNonce);
    }

    this.lastError = null;
    this.autoplayBlocked = false;
    this._lastRequestedStartSec = Math.max(0, Number(startSec) || 0);
    this._setState(AUDIO_STATES.LOADING);

    let targetUrl;
    if (this._blobFallbackUsed.has(src)) {
      targetUrl = src;
    } else {
      try {
        targetUrl = await this.preloadAudio(src);
      } catch (err) {
        if (myNonce !== this.loadNonce) return false;
        this.lastError = String(err?.message || err);
        this._setState(AUDIO_STATES.ERROR);
        return false;
      }
    }
    if (myNonce !== this.loadNonce) return false;

    const el = this._ensureAudioElement();
    try {
      el.pause();
    } catch {
      // Ignore
    }
    this.tourAudioMeta = { stationIdx, lang, src };
    if (el.src !== targetUrl || el.error) {
      el.src = targetUrl;
    }
    el.playbackRate = this.playbackRate;

    return this._seekAndMaybePlay(startSec, autoPlay, myNonce);
  }

  async _seekAndMaybePlay(targetSec, autoPlay, myNonce) {
    const el = this._ensureAudioElement();
    const clampedSec = Math.max(0, Number(targetSec) || 0);
    this._lastRequestedStartSec = clampedSec;

    // Prevent 0:00 flash when jumping into a track before metadata is ready
    if (el.readyState < 1) {
      await new Promise((resolve) => {
        let timer = null;
        const done = () => {
          if (timer !== null) {
            clearTimeout(timer);
            timer = null;
          }
          el.removeEventListener('loadedmetadata', done);
          el.removeEventListener('error', done);
          resolve();
        };
        timer = setTimeout(done, 4000);
        el.addEventListener('loadedmetadata', done, { once: true });
        el.addEventListener('error', done, { once: true });
      });
      if (myNonce !== this.loadNonce) return false;
    }

    const dur = Number.isFinite(el.duration) ? el.duration : 0;
    if (dur > 0) {
      const safe = Math.min(Math.max(0, clampedSec), Math.max(0, dur - 0.05));
      if (Math.abs(el.currentTime - safe) > 0.06) {
        try {
          el.currentTime = safe;
        } catch {
          // Ignore seek errors on unloaded media
        }
      }
    }

    el.playbackRate = this.playbackRate;
    if (!autoPlay) {
      this._setState(AUDIO_STATES.PAUSED);
      return true;
    }

    try {
      await el.play();
      if (myNonce !== this.loadNonce) return false;
      this.autoplayBlocked = false;
      this._setState(AUDIO_STATES.PLAYING);
      return true;
    } catch {
      if (myNonce !== this.loadNonce) return false;
      this.autoplayBlocked = true;
      this._setState(AUDIO_STATES.PAUSED);
      if (typeof this._onAutoplayBlocked === 'function') this._onAutoplayBlocked();
      return false;
    }
  }

  pause() {
    this.loadNonce++;
    if (this.audio) {
      try {
        this.audio.pause();
      } catch {
        // Ignore
      }
    }
    if (this.state !== AUDIO_STATES.IDLE && this.state !== AUDIO_STATES.ERROR) {
      this._setState(AUDIO_STATES.PAUSED);
    }
  }

  async resume() {
    if (!this.audio || !this.audio.src) return false;
    this.audio.playbackRate = this.playbackRate;
    try {
      await this.audio.play();
      this.autoplayBlocked = false;
      this._setState(AUDIO_STATES.PLAYING);
      return true;
    } catch {
      this.autoplayBlocked = true;
      this._setState(AUDIO_STATES.PAUSED);
      if (typeof this._onAutoplayBlocked === 'function') this._onAutoplayBlocked();
      return false;
    }
  }

  stop() {
    this.loadNonce++;
    if (this.audio) {
      try {
        this.audio.pause();
        this.audio.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    this.tourAudioMeta = { stationIdx: -1, lang: this.tourAudioMeta.lang, src: null };
    this.autoplayBlocked = false;
    this.lastError = null;
    this._setState(AUDIO_STATES.IDLE);
  }

  getCurrentTimeSec() {
    if (!this.audio || !this.audio.src) return 0;
    return Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
  }

  getAudioState() {
    return {
      state: this.state,
      manifestLoaded: this.manifestLoaded,
      trackCount: this.byKey.size,
      meta: { ...this.tourAudioMeta },
      currentTimeSec: Number(this.getCurrentTimeSec().toFixed(2)),
      playbackRate: this.playbackRate,
      waitFrozen: this.waitFrozen,
      autoplayBlocked: this.autoplayBlocked,
      cachedBlobs: this.blobCache.size,
      lastError: this.lastError,
    };
  }

  dispose() {
    this.stop();
    if (this.audio) {
      this.audio.removeEventListener('ended', this._boundEnded);
      this.audio.removeEventListener('waiting', this._boundWaiting);
      this.audio.removeEventListener('playing', this._boundPlaying);
      this.audio.removeEventListener('error', this._boundError);
      this.audio = null;
    }
    for (const url of this.blobCache.values()) {
      URL.revokeObjectURL(url);
    }
    this.blobCache.clear();
  }
}
