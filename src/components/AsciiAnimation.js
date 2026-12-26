/**
 * AsciiAnimation — Frame-by-Frame Live Monospace Text Renderer
 * Samples either a looping video (`videoSrc`) or a procedural motion-graphic canvas
 * frame-by-frame into crisp luminance-mapped ASCII characters (` .:-=+*#%@`),
 * complete with cursor ripple highlight, frame counter, and IntersectionObserver pause.
 */
(function (global) {
  'use strict';

  /* ================= CONFIG (Drop in your own MP4/WebM videoSrc anytime) ================= */
  const DEFAULT_CONFIG = {
    videoSrc: '',              // Optional: e.g., 'assets/loop.mp4' — falls back to procedural canvas
    cols: 68,
    rows: 26,
    ramp: ' .:-=+*#%@',
    label: 'ASCII_STREAM // 60FPS MONOSPACE',
  };

  class AsciiAnimation {
    constructor(container, userConfig = {}) {
      this.container = typeof container === 'string' ? document.querySelector(container) : container;
      if (!this.container) return;

      this.config = { ...DEFAULT_CONFIG, ...userConfig };
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.isMobile = window.matchMedia('(max-width: 640px)').matches;
      this.cols = this.isMobile ? 46 : this.config.cols;
      this.rows = this.isMobile ? 20 : this.config.rows;
      this.isVisible = true;
      this.rafId = null;
      this.frameCount = 0;
      this.pointer = { col: -10, row: -10, active: false };
      this.videoReady = false;

      this._initDOM();
      this._initSourceCanvas();
      this._initObserver();
      this._bindEvents();

      if (this.config.videoSrc) {
        this._initVideo();
      }
      this._renderFrame(0);
      if (!this.reducedMotion && this.isVisible) {
        this._startLoop();
      }
    }

    _initDOM() {
      this.container.classList.add('ascii-frame');
      this.container.innerHTML = `
        <div class="ascii-bar">
          <span class="ascii-title">${this.config.label}</span>
          <span class="ascii-counter" data-ascii-counter>FRAME 0000 · ${this.cols}×${this.rows}</span>
        </div>
        <div class="ascii-stage">
          <pre class="ascii-pre" aria-label="Looping ASCII motion graphic"></pre>
        </div>
        <div class="ascii-bar" style="border-top:1px solid rgba(148,163,184,0.15);border-bottom:none;color:#64748b;">
          <span>char ramp: " .:-=+*#%@"</span>
          <span>hover for cursor ripple</span>
        </div>
      `;
      this.preEl = this.container.querySelector('.ascii-pre');
      this.counterEl = this.container.querySelector('[data-ascii-counter]');
      this.stageEl = this.container.querySelector('.ascii-stage');
    }

    _initSourceCanvas() {
      this.srcCanvas = document.createElement('canvas');
      this.srcCanvas.width = this.cols;
      this.srcCanvas.height = this.rows;
      this.srcCtx = this.srcCanvas.getContext('2d', { willReadFrequently: true });
    }

    _initVideo() {
      const video = document.createElement('video');
      video.src = this.config.videoSrc;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.crossOrigin = 'anonymous';
      video.addEventListener('canplay', () => {
        this.videoReady = true;
        video.play().catch(() => {});
      });
      video.addEventListener('error', () => {
        this.videoReady = false;
      });
      this.video = video;
    }

    _initObserver() {
      if (!('IntersectionObserver' in window)) return;
      this.io = new IntersectionObserver(
        entries => {
          this.isVisible = entries[0].isIntersecting;
          if (this.video && this.videoReady) {
            if (this.isVisible && !this.reducedMotion) this.video.play().catch(() => {});
            else this.video.pause();
          }
          if (this.isVisible && !this.rafId && !this.reducedMotion) {
            this._startLoop();
          } else if (!this.isVisible && this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
          }
        },
        { threshold: 0.05 }
      );
      this.io.observe(this.container);
    }

    _bindEvents() {
      this._onMove = e => {
        const rect = this.preEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        this.pointer.col = ((e.clientX - rect.left) / rect.width) * this.cols;
        this.pointer.row = ((e.clientY - rect.top) / rect.height) * this.rows;
        this.pointer.active = true;
      };
      this._onLeave = () => {
        this.pointer.active = false;
        this.pointer.col = -10;
        this.pointer.row = -10;
      };
      this.stageEl.addEventListener('pointermove', this._onMove, { passive: true });
      this.stageEl.addEventListener('pointerleave', this._onLeave);
    }

    _drawProceduralFrame(t) {
      const ctx = this.srcCtx;
      const w = this.cols;
      const h = this.rows;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);

      // Orbiting 3D-like wave ribbon + pulsing core field
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const nx = (x / w) * 2 - 1;
          const ny = ((y / h) * 2 - 1) * 1.15;
          const r = Math.hypot(nx, ny);
          const a = Math.atan2(ny, nx);
          const wave1 = Math.sin(r * 7.5 - t * 2.4 + Math.cos(a * 3 + t) * 1.4);
          const wave2 = Math.cos(nx * 4.2 + t * 1.3) * Math.sin(ny * 4.2 - t * 1.1);
          const ring = Math.exp(-Math.pow(r - (0.52 + Math.sin(t * 0.9) * 0.14), 2) * 18);
          let val = (wave1 * 0.36 + wave2 * 0.28 + ring * 0.95 + 0.35);
          val = Math.max(0, Math.min(1, val));
          const c = Math.round(val * 255);
          ctx.fillStyle = `rgb(${c},${c},${c})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    _renderFrame(now) {
      const t = now * 0.001;
      if (this.videoReady && this.video) {
        this.srcCtx.drawImage(this.video, 0, 0, this.cols, this.rows);
      } else {
        this._drawProceduralFrame(t);
      }

      const data = this.srcCtx.getImageData(0, 0, this.cols, this.rows).data;
      const ramp = this.config.ramp;
      const rampLen = ramp.length - 1;
      const lines = [];

      for (let y = 0; y < this.rows; y++) {
        let rowStr = '';
        for (let x = 0; x < this.cols; x++) {
          const idx = (y * this.cols + x) * 4;
          let lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;

          if (this.pointer.active) {
            const dx = (x - this.pointer.col) * 0.55;
            const dy = y - this.pointer.row;
            const dist = Math.hypot(dx, dy);
            if (dist < 6.5) {
              const ripple = Math.sin(dist * 1.6 - t * 10) * 0.25 + (1 - dist / 6.5) * 0.45;
              lum = Math.max(0, Math.min(1, lum + ripple));
            }
          }

          const ch = ramp[Math.round(lum * rampLen)];
          rowStr += ch;
        }
        lines.push(rowStr);
      }

      this.preEl.textContent = lines.join('\n');
      this.frameCount++;
      if (this.counterEl && (this.frameCount % 3 === 0 || this.frameCount === 1)) {
        const padded = String(this.frameCount % 10000).padStart(4, '0');
        this.counterEl.textContent = `FRAME ${padded} · ${this.cols}×${this.rows}`;
      }
    }

    _startLoop() {
      let last = 0;
      const tick = now => {
        if (!this.isVisible || this.reducedMotion) {
          this.rafId = null;
          return;
        }
        if (now - last >= 33) { // ~30-60fps smooth monospace redraw without DOM thrash
          this._renderFrame(now);
          last = now;
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this.io) this.io.disconnect();
      this.stageEl.removeEventListener('pointermove', this._onMove);
      this.stageEl.removeEventListener('pointerleave', this._onLeave);
      if (this.video) {
        this.video.pause();
        this.video.src = '';
      }
    }
  }

  global.PortfolioEffects = global.PortfolioEffects || {};
  global.PortfolioEffects.AsciiAnimation = AsciiAnimation;
})(window);
