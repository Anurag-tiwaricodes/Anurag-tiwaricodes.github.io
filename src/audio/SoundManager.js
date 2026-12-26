/**
 * SoundManager — Hybrid Studio Foley Engine
 * Uses custom `.mp3` files from `/public/audio/` (`/audio/`) when present, and falls back
 * seamlessly to a procedural Web Audio API Foley synthesizer for every interaction sound.
 */
(function (global) {
  'use strict';

  const SOUND_KEYS = [
    'doorOpen',
    'lampSwitch',
    'remoteClick',
    'tvPowerOn',
    'tvPowerOff',
    'cdHover',
    'cdTrayOpen',
    'cdInsert',
    'cdTrayClose',
    'cdSpinUp',
  ];

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.buffers = new Map();
      this.lastHoverAt = 0;
      this._manifestLoaded = false;
      this._loadManifest();
    }

    _ensureCtx() {
      if (this.muted) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    unlock() {
      this._ensureCtx();
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      return this.muted;
    }

    async _loadManifest() {
      if (this._manifestLoaded) return;
      this._manifestLoaded = true;
      const candidates = ['public/audio/manifest.json', 'audio/manifest.json'];
      let basePrefix = 'audio/';
      let files = [];
      for (const url of candidates) {
        try {
          const res = await fetch(url, { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.files)) {
              files = data.files;
              basePrefix = url.replace('manifest.json', '');
              break;
            }
          }
        } catch (e) {
          // fallback cleanly to procedural synthesis
        }
      }
      if (!files.length) return;
      for (const key of SOUND_KEYS) {
        const match = files.find(f => f === `${key}.mp3`);
        if (match) {
          try {
            const res = await fetch(basePrefix + match);
            if (res.ok) {
              const arr = await res.arrayBuffer();
              this._customAudioRaw = this._customAudioRaw || new Map();
              this._customAudioRaw.set(key, arr);
            }
          } catch (e) {}
        }
      }
    }

    async _playCustomBuffer(key) {
      if (this.muted) return false;
      const ctx = this._ensureCtx();
      if (!ctx) return false;
      if (this.buffers.has(key)) {
        const src = ctx.createBufferSource();
        src.buffer = this.buffers.get(key);
        src.connect(ctx.destination);
        src.start();
        return true;
      }
      if (this._customAudioRaw && this._customAudioRaw.has(key)) {
        try {
          const raw = this._customAudioRaw.get(key).slice(0);
          const decoded = await ctx.decodeAudioData(raw);
          this.buffers.set(key, decoded);
          const src = ctx.createBufferSource();
          src.buffer = decoded;
          src.connect(ctx.destination);
          src.start();
          return true;
        } catch (e) {}
      }
      return false;
    }

    _noiseBurst(ctx, duration, filterType, freqStart, freqEnd, q, gainPeak, delay = 0) {
      const sampleRate = ctx.sampleRate;
      const len = Math.max(1, Math.floor(sampleRate * duration));
      const buf = ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(q, ctx.currentTime + delay);
      filter.frequency.setValueAtTime(freqStart, ctx.currentTime + delay);
      if (freqEnd !== freqStart) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), ctx.currentTime + delay + duration);
      }

      const gain = ctx.createGain();
      const t0 = ctx.currentTime + delay;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainPeak), t0 + Math.min(0.015, duration * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t0);
      src.stop(t0 + duration + 0.02);
    }

    _tone(ctx, type, fStart, fEnd, duration, gainPeak, delay = 0) {
      const osc = ctx.createOscillator();
      osc.type = type;
      const t0 = ctx.currentTime + delay;
      osc.frequency.setValueAtTime(Math.max(20, fStart), t0);
      if (fEnd !== fStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t0 + duration);
      }
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainPeak), t0 + Math.min(0.018, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    }

    async play(key) {
      if (this.muted) return;
      if (key === 'cdHover') {
        const now = performance.now();
        if (now - this.lastHoverAt < 95) return;
        this.lastHoverAt = now;
      }

      if (await this._playCustomBuffer(key)) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;

      switch (key) {
        case 'doorOpen':
          // Brass latch click + warm wood creak sweep
          this._noiseBurst(ctx, 0.045, 'bandpass', 1800, 900, 3.0, 0.12, 0.0);
          this._tone(ctx, 'triangle', 180, 120, 0.07, 0.10, 0.01);
          this._tone(ctx, 'sawtooth', 142, 186, 0.52, 0.045, 0.09);
          this._noiseBurst(ctx, 0.58, 'bandpass', 280, 420, 4.2, 0.06, 0.08);
          break;

        case 'lampSwitch':
          // Crisp two-stage mechanical toggle switch click
          this._noiseBurst(ctx, 0.024, 'bandpass', 2900, 1200, 2.4, 0.18, 0.0);
          this._tone(ctx, 'square', 680, 320, 0.018, 0.08, 0.0);
          this._noiseBurst(ctx, 0.018, 'highpass', 2200, 2200, 1.5, 0.09, 0.022);
          break;

        case 'remoteClick':
          // Tactile rubber dome IR remote micro-click
          this._noiseBurst(ctx, 0.018, 'bandpass', 2400, 1100, 2.8, 0.14, 0.0);
          this._tone(ctx, 'sine', 950, 420, 0.022, 0.06, 0.0);
          break;

        case 'tvPowerOn':
          // Electronic relay click + rising power-on chime + subtle sub hum
          this._noiseBurst(ctx, 0.03, 'bandpass', 2200, 1000, 2.0, 0.16, 0.0);
          this._tone(ctx, 'sine', 261.6, 261.6, 0.34, 0.09, 0.04);
          this._tone(ctx, 'sine', 392.0, 392.0, 0.36, 0.09, 0.11);
          this._tone(ctx, 'triangle', 523.25, 523.25, 0.44, 0.085, 0.18);
          this._tone(ctx, 'sine', 65, 92, 0.42, 0.06, 0.03);
          break;

        case 'tvPowerOff':
          // Downward CRT/OLED power-down capacitor chirp + relay click
          this._tone(ctx, 'sine', 420, 58, 0.32, 0.10, 0.0);
          this._noiseBurst(ctx, 0.03, 'lowpass', 1100, 280, 1.5, 0.13, 0.24);
          break;

        case 'cdHover':
          // Subtle jewel-case crystal tick
          this._tone(ctx, 'sine', 1320, 1680, 0.032, 0.035, 0.0);
          break;

        case 'cdTrayOpen':
          // Stepper servo slide + tray detent release
          this._noiseBurst(ctx, 0.03, 'bandpass', 1400, 800, 2.2, 0.11, 0.0);
          this._tone(ctx, 'sawtooth', 145, 220, 0.38, 0.045, 0.02);
          this._noiseBurst(ctx, 0.36, 'bandpass', 580, 740, 2.8, 0.075, 0.02);
          break;

        case 'cdInsert':
          // Center spindle click + polycarbonate tap
          this._tone(ctx, 'triangle', 520, 240, 0.045, 0.10, 0.0);
          this._noiseBurst(ctx, 0.028, 'bandpass', 3200, 1600, 2.5, 0.12, 0.01);
          break;

        case 'cdTrayClose':
          // Tray retract servo + latch lock thud
          this._tone(ctx, 'sawtooth', 215, 138, 0.36, 0.045, 0.0);
          this._noiseBurst(ctx, 0.34, 'bandpass', 680, 480, 2.6, 0.07, 0.0);
          this._tone(ctx, 'sine', 110, 55, 0.07, 0.11, 0.33);
          this._noiseBurst(ctx, 0.03, 'lowpass', 900, 400, 1.8, 0.12, 0.33);
          break;

        case 'cdSpinUp':
          // ~0.85s accelerating optical spindle sweep + laser seek tick
          this._tone(ctx, 'sine', 120, 880, 0.85, 0.055, 0.0);
          this._tone(ctx, 'triangle', 240, 1420, 0.82, 0.028, 0.05);
          this._noiseBurst(ctx, 0.82, 'bandpass', 420, 2200, 3.6, 0.055, 0.02);
          this._noiseBurst(ctx, 0.02, 'highpass', 3400, 3400, 2.0, 0.07, 0.72);
          break;

        default:
          break;
      }
    }
  }

  global.PortfolioEffects = global.PortfolioEffects || {};
  global.PortfolioEffects.SoundManager = SoundManager;
})(window);
