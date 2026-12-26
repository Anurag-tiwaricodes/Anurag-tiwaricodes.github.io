/**
 * SpiralGallery — Unobstructed 3D Orbiting Media Carousel ("Memories During Work")
 * Renders photos and looping video clips orbiting smoothly in 3D depth space without
 * any center overlay obstructing the moving frames. Supports drag, wheel momentum,
 * hover pause, bottom edge controls, and lightbox inspection on click.
 */
(function (global) {
  'use strict';

  const DEFAULT_CONFIG = {
    autoSpeed: 0.0021,
    lerpEase: 0.085,
    items: [],
    onSelect: null,
  };

  class SpiralGallery {
    constructor(container, userConfig = {}) {
      this.container = typeof container === 'string' ? document.querySelector(container) : container;
      if (!this.container) return;

      this.config = { ...DEFAULT_CONFIG, ...userConfig };
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.isVisible = true;
      this.rafId = null;

      this.angle = 0;
      this.targetAngle = 0;
      this.isDragging = false;
      this.dragMoved = false;
      this.startX = 0;
      this.hovered = false;

      this._initDOM();
      this._initObserver();
      this._bindEvents();
      this._layout(true);
      if (!this.reducedMotion && this.isVisible) {
        this._startLoop();
      }
    }

    _initDOM() {
      this.container.classList.add('sg-wrapper');
      this.container.innerHTML = `
        <div class="sg-stage" role="region" aria-label="Memories during work 3D gallery">
          <div class="sg-orbit"></div>
        </div>
        <div class="sg-controls-bar">
          <button class="sg-ctrl-btn" type="button" data-sg-dir="-1" aria-label="Previous memory">← Prev</button>
          <span class="sg-hint">Drag, wheel, or click any memory</span>
          <button class="sg-ctrl-btn" type="button" data-sg-dir="1" aria-label="Next memory">Next →</button>
        </div>
      `;

      this.stage = this.container.querySelector('.sg-stage');
      this.orbit = this.container.querySelector('.sg-orbit');

      this.cards = this.config.items.map((item, idx) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'sg-card sg-memory-card';
        el.setAttribute('data-sg-index', String(idx));
        el.setAttribute('aria-label', `Open ${item.title || `Memory ${idx + 1}`}`);

        const isVideo = item.type === 'video';
        const mediaHtml = isVideo
          ? `<video class="sg-media" src="${item.src}" autoplay muted loop playsinline preload="metadata"></video>`
          : `<img class="sg-media" src="${item.src}" alt="${item.title || 'Work memory'}" loading="${idx < 5 ? 'eager' : 'lazy'}" />`;

        el.innerHTML = `
          <div class="sg-thumb">
            ${mediaHtml}
            ${isVideo ? '<span class="sg-badge">Clip</span>' : ''}
          </div>
          <div class="sg-card-body">
            <div class="sg-card-top">
              <span class="sg-num">${String(idx + 1).padStart(2, '0')}</span>
              <span class="sg-open-tag">${item.tag || 'Work Memory'}</span>
            </div>
            <h3>${item.title || 'Moment'}</h3>
          </div>
        `;
        this.orbit.appendChild(el);
        return el;
      });
    }

    _initObserver() {
      if (!('IntersectionObserver' in window)) return;
      this.io = new IntersectionObserver(
        entries => {
          this.isVisible = entries[0].isIntersecting;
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
      this._onDown = e => {
        if (e.target.closest('.sg-controls-bar')) return;
        this.isDragging = true;
        this.dragMoved = false;
        this.startX = e.clientX;
        this.stage.classList.add('dragging');
      };

      this._onMove = e => {
        if (!this.isDragging) return;
        const dx = e.clientX - this.startX;
        if (Math.abs(dx) > 5) this.dragMoved = true;
        this.startX = e.clientX;
        this.targetAngle += dx * 0.0058;
      };

      this._onUp = () => {
        this.isDragging = false;
        this.stage.classList.remove('dragging');
      };

      this._onWheel = e => {
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY * 0.55;
        if (this.hovered) {
          e.preventDefault();
          this.targetAngle += delta * 0.0024;
        }
      };

      this._onEnter = () => { this.hovered = true; };
      this._onLeave = () => { this.hovered = false; };
      this._onResize = () => this._layout(true);

      this.stage.addEventListener('pointerdown', this._onDown);
      window.addEventListener('pointermove', this._onMove, { passive: true });
      window.addEventListener('pointerup', this._onUp);
      this.stage.addEventListener('wheel', this._onWheel, { passive: false });
      this.stage.addEventListener('mouseenter', this._onEnter);
      this.stage.addEventListener('mouseleave', this._onLeave);
      window.addEventListener('resize', this._onResize, { passive: true });

      this.container.querySelectorAll('.sg-ctrl-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const dir = Number(btn.dataset.sgDir) || 1;
          const step = (Math.PI * 2) / Math.max(1, this.cards.length);
          this.targetAngle += dir * step;
        });
      });

      this.cards.forEach((card, idx) => {
        card.addEventListener('mouseenter', () => { this.hovered = true; });
        card.addEventListener('click', e => {
          if (this.dragMoved) {
            e.preventDefault();
            return;
          }
          const item = this.config.items[idx];
          if (typeof this.config.onSelect === 'function' && item) {
            this.config.onSelect(item, idx);
          }
        });
      });
    }

    _layout(snap = false) {
      const n = this.cards.length;
      if (!n) return;

      if (snap) {
        this.angle = this.targetAngle;
      } else {
        if (!this.hovered && !this.isDragging && !this.reducedMotion) {
          this.targetAngle += this.config.autoSpeed;
        }
        this.angle += (this.targetAngle - this.angle) * this.config.lerpEase;
      }

      const rect = this.stage.getBoundingClientRect();
      const stageW = Math.max(320, rect.width || 960);
      const isCompact = stageW < 720;
      const rx = isCompact ? stageW * 0.42 : Math.min(500, stageW * 0.45);
      const rz = isCompact ? 190 : 320;
      const verticalTilt = isCompact ? 26 : 38;
      const pitch = isCompact ? 10 : 14;

      for (let i = 0; i < n; i++) {
        const theta = this.angle + (i / n) * Math.PI * 2;
        const x = Math.sin(theta) * rx;
        const z = Math.cos(theta) * rz;
        const y = Math.cos(theta) * verticalTilt + Math.sin(theta * 2 + i * 0.4) * pitch - 4;

        const depth = (z + rz) / (2 * rz);
        const scale = (isCompact ? 0.56 : 0.62) + depth * (isCompact ? 0.42 : 0.42);
        const opacity = depth >= 0.42 ? 1 : Math.max(0.05, (depth - 0.1) / 0.32);
        const rotY = -Math.sin(theta) * 20;
        const blur = depth < 0.35 ? (0.35 - depth) * 4.2 : 0;
        const bright = depth < 0.65 ? (0.76 + (depth / 0.65) * 0.24) : 1;

        const card = this.cards[i];
        card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${rotY.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
        card.style.opacity = opacity.toFixed(3);
        card.style.zIndex = String(Math.round(depth * 50) + 5);
        const filters = [];
        if (blur > 0.2) filters.push(`blur(${blur.toFixed(1)}px)`);
        if (bright < 0.99) filters.push(`brightness(${bright.toFixed(2)})`);
        card.style.filter = filters.length ? filters.join(' ') : 'none';
        card.style.pointerEvents = depth > 0.26 ? 'auto' : 'none';
        card.classList.toggle('is-front', depth > 0.78);
      }
    }

    _startLoop() {
      const tick = () => {
        if (!this.isVisible || this.reducedMotion) {
          this.rafId = null;
          return;
        }
        this._layout(false);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this.io) this.io.disconnect();
      this.stage.removeEventListener('pointerdown', this._onDown);
      window.removeEventListener('pointermove', this._onMove);
      window.removeEventListener('pointerup', this._onUp);
      this.stage.removeEventListener('wheel', this._onWheel);
      this.stage.removeEventListener('mouseenter', this._onEnter);
      this.stage.removeEventListener('mouseleave', this._onLeave);
      window.removeEventListener('resize', this._onResize);
    }
  }

  global.PortfolioEffects = global.PortfolioEffects || {};
  global.PortfolioEffects.SpiralGallery = SpiralGallery;
})(window);
