/**
 * SpiralGallery — 3D Helical Orbiting Project Showcase
 * Project thumbnail cards orbit smoothly in 3D depth space around the centered headline.
 * Supports wheel momentum, click/touch drag inertia (lerp), hover pause, and modal trigger.
 */
(function (global) {
  'use strict';

  /* ================= CONFIG (Swap project thumbnails & orbit tuning) ================= */
  const DEFAULT_CONFIG = {
    headline: "Things I've Built",
    eyebrow: '// 3d project showcase',
    subtext: 'Drag or scroll horizontally through my live and open-source projects orbiting in 3D space. Click any card to inspect the full case study.',
    autoSpeed: 0.0022,
    lerpEase: 0.085,
    radiusXRatio: 0.37,     // Horizontal ellipse radius relative to stage width
    helixPitch: 56,         // Vertical helical elevation spread (px)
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
        <div class="sg-stage" role="region" aria-label="3D orbiting project showcase">
          <div class="sg-center-copy">
            <span class="eyebrow">${this.config.eyebrow}</span>
            <h2 class="sec">${this.config.headline}</h2>
            <p class="sub">${this.config.subtext}</p>
            <div class="sg-controls">
              <button class="sg-ctrl-btn" type="button" data-sg-dir="-1" aria-label="Previous project">← Prev</button>
              <span class="sg-hint">Drag or Wheel to Orbit</span>
              <button class="sg-ctrl-btn" type="button" data-sg-dir="1" aria-label="Next project">Next →</button>
            </div>
          </div>
          <div class="sg-orbit"></div>
        </div>
      `;

      this.stage = this.container.querySelector('.sg-stage');
      this.orbit = this.container.querySelector('.sg-orbit');

      this.cards = this.config.items.map((item, idx) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'sg-card';
        el.setAttribute('data-sg-index', String(idx));
        el.setAttribute('aria-label', `Inspect ${item.title}`);
        el.innerHTML = `
          <div class="sg-thumb">
            <img src="${item.image}" alt="${item.title} preview" loading="lazy" />
            <span class="sg-badge">${item.badge || ''}</span>
          </div>
          <div class="sg-card-body">
            <div class="sg-card-top">
              <span class="sg-num">${item.num || String(idx + 1).padStart(2, '0')}</span>
              <span class="sg-open-tag">Case Study ↗</span>
            </div>
            <h3>${item.title}</h3>
            <p>${item.short || ''}</p>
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
        this.targetAngle += dx * 0.0065;
      };

      this._onUp = () => {
        this.isDragging = false;
        this.stage.classList.remove('dragging');
      };

      this._onWheel = e => {
        // Horizontal wheel or shift-wheel or pointer directly over stage orbits smoothly
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY * 0.6;
        if (this.hovered) {
          e.preventDefault();
          this.targetAngle += delta * 0.0028;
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
            this.config.onSelect(item);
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
      const rx = isCompact ? stageW * 0.33 : Math.min(430, stageW * this.config.radiusXRatio);
      const rz = isCompact ? 150 : 235;
      const verticalTilt = isCompact ? 76 : 112;
      const pitch = isCompact ? 14 : 20;

      for (let i = 0; i < n; i++) {
        const theta = this.angle + (i / n) * Math.PI * 2;
        const x = Math.sin(theta) * rx;
        const z = Math.cos(theta) * rz;
        // Tilted helical orbit: front cards glide cleanly below the centered headline,
        // side cards flank left/right, and rear cards arc behind & above.
        const y = Math.cos(theta) * verticalTilt + Math.sin(theta * 2 + i * 0.5) * pitch + (isCompact ? 34 : 30);

        // Depth factor: 0 (back) -> 1 (front)
        const depth = (z + rz) / (2 * rz);
        const scale = (isCompact ? 0.68 : 0.72) + depth * (isCompact ? 0.32 : 0.34);
        const opacity = 0.25 + depth * 0.75;
        const rotY = -Math.sin(theta) * 22;
        const blur = depth < 0.30 ? (0.30 - depth) * 3.2 : 0;

        const card = this.cards[i];
        card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${rotY.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
        card.style.opacity = opacity.toFixed(3);
        card.style.zIndex = String(Math.round(depth * 40) + 5);
        card.style.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : 'none';
        card.classList.toggle('is-front', depth > 0.72);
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
