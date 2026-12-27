/**
 * VenomCursor — Hero Stage & Kinetic Name Symbiote Cursor System
 * Attaches an SVG gooey-filtered symbiote canvas across the Hero section and wraps
 * the hero name letters so viscous black tendrils latch between cursor & letters.
 */
(function (global) {
  'use strict';

  const DEFAULT_CONFIG = {
    heroSelector: '#top',
    nameSelector: '#heroName',
    maxReach: 138,
    trailCount: 5,
    letterPull: 4.5,
  };

  function ensureGooFilter() {
    if (document.getElementById('venomSymbioteSvg')) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'venomSymbioteSvg';
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;opacity:0;';
    svg.innerHTML = `
      <defs>
        <filter id="venomGooFilter" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="5.5" result="blur" />
          <feColorMatrix in="blur" mode="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo" />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </defs>
    `;
    document.body.appendChild(svg);
  }

  class VenomCursor {
    constructor(userConfig = {}) {
      this.config = { ...DEFAULT_CONFIG, ...userConfig };
      this.hero = document.querySelector(this.config.heroSelector);
      this.nameEl = document.querySelector(this.config.nameSelector);
      if (!this.hero || !this.nameEl) return;

      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.finePointer = window.matchMedia('(pointer: fine)').matches;
      this.isVisible = true;
      this.rafId = null;
      this.active = false;
      this.insideName = false;
      this.pointer = { x: -999, y: -999 };
      this.cursorOrb = { x: -999, y: -999, vx: 0, vy: 0 };
      this.trail = Array.from({ length: this.config.trailCount }, (_, i) => ({
        x: -999,
        y: -999,
        r: Math.max(3.5, 10 - i * 1.45),
      }));
      this.letterNodes = [];

      ensureGooFilter();
      this._wrapLetters();
      this._initCanvas();
      this._initObserver();
      this._bindEvents();
    }

    _wrapLetters() {
      const fullText = this.nameEl.textContent.trim();
      this.nameEl.setAttribute('aria-label', fullText);
      this.nameEl.innerHTML = '';

      const words = fullText.split(/\s+/);
      words.forEach((word, wIdx) => {
        const wordSpan = document.createElement('span');
        wordSpan.className = 'hero-word';
        for (let i = 0; i < word.length; i++) {
          const ch = document.createElement('span');
          ch.className = 'hero-char';
          ch.textContent = word[i];
          ch.setAttribute('aria-hidden', 'true');
          wordSpan.appendChild(ch);
          this.letterNodes.push({
            el: ch,
            cx: 0,
            cy: 0,
            ox: 0,
            oy: 0,
            stretch: 0,
            phase: (wIdx * 7 + i) * 0.65,
          });
        }
        this.nameEl.appendChild(wordSpan);
        if (wIdx < words.length - 1) {
          this.nameEl.appendChild(document.createTextNode(' '));
        }
      });

      this._measureLetters();
    }

    _measureLetters() {
      const hRect = this.hero.getBoundingClientRect();
      this.heroBox = hRect;
      for (let i = 0; i < this.letterNodes.length; i++) {
        const item = this.letterNodes[i];
        const r = item.el.getBoundingClientRect();
        item.cx = r.left - hRect.left + r.width * 0.5;
        item.cy = r.top - hRect.top + r.height * 0.5;
      }
    }

    _initCanvas() {
      this.canvas = document.createElement('canvas');
      this.canvas.className = 'vc-canvas';
      this.canvas.setAttribute('aria-hidden', 'true');
      this.hero.style.position = 'relative';
      this.hero.appendChild(this.canvas);
      this.ctx = this.canvas.getContext('2d');
      this._resize();
    }

    _resize() {
      const rect = this.hero.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.dpr = dpr;
      this.w = Math.max(300, rect.width);
      this.h = Math.max(300, rect.height);
      this.canvas.width = Math.round(this.w * dpr);
      this.canvas.height = Math.round(this.h * dpr);
      this._measureLetters();
    }

    _initObserver() {
      if (!('IntersectionObserver' in window)) return;
      this.io = new IntersectionObserver(
        entries => {
          this.isVisible = entries[0].isIntersecting;
          if (!this.isVisible) {
            this.active = false;
            if (this.rafId) {
              cancelAnimationFrame(this.rafId);
              this.rafId = null;
            }
          } else {
            this._measureLetters();
          }
        },
        { threshold: 0.05 }
      );
      this.io.observe(this.hero);
    }

    _bindEvents() {
      if (!this.finePointer || this.reducedMotion) return;

      this._onMove = e => {
        if (!this.isVisible) return;
        const rect = this.hero.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        if (x >= 0 && x <= rect.width && y >= 0 && y <= rect.height) {
          this.pointer.x = x;
          this.pointer.y = y;
          if (this.cursorOrb.x < -100) {
            this.cursorOrb.x = x;
            this.cursorOrb.y = y;
            this.trail.forEach(t => {
              t.x = x;
              t.y = y;
            });
          }
          this.active = true;
          const nRect = this.nameEl.getBoundingClientRect();
          this.insideName =
            e.clientX >= nRect.left - 48 &&
            e.clientX <= nRect.right + 48 &&
            e.clientY >= nRect.top - 48 &&
            e.clientY <= nRect.bottom + 48;
          this._ensureLoop();
        } else {
          this.active = false;
          this.insideName = false;
        }
      };

      this._onLeave = () => {
        this.active = false;
        this.insideName = false;
      };

      this._onNameClick = e => {
        this._measureLetters();
        const rect = this.hero.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        // Symbiote pulse wave across letters on click
        this.letterNodes.forEach(item => {
          const dx = item.cx - cx;
          const dy = item.cy - cy;
          const dist = Math.max(20, Math.hypot(dx, dy));
          item.ox += (dx / dist) * 14;
          item.oy += (dy / dist) * 14;
        });
        this._ensureLoop();
      };

      this._onResize = () => this._resize();

      this.hero.addEventListener('pointermove', this._onMove, { passive: true });
      this.hero.addEventListener('pointerleave', this._onLeave);
      this.nameEl.addEventListener('click', this._onNameClick);
      window.addEventListener('resize', this._onResize, { passive: true });
    }

    _ensureLoop() {
      if (this.rafId || this.reducedMotion || !this.isVisible) return;
      const tick = now => {
        const running = this._draw(now * 0.001);
        if (running && this.isVisible && !this.reducedMotion) {
          this.rafId = requestAnimationFrame(tick);
        } else {
          this.rafId = null;
          if (!running && this.ctx) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
          }
        }
      };
      this.rafId = requestAnimationFrame(tick);
    }

    _draw(t) {
      if (!this.ctx) return false;
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.w, this.h);

      let motion = 0;

      if (this.active) {
        const dx = this.pointer.x - this.cursorOrb.x;
        const dy = this.pointer.y - this.cursorOrb.y;
        this.cursorOrb.vx = (this.cursorOrb.vx + dx * 0.24) * 0.64;
        this.cursorOrb.vy = (this.cursorOrb.vy + dy * 0.24) * 0.64;
        this.cursorOrb.x += this.cursorOrb.vx;
        this.cursorOrb.y += this.cursorOrb.vy;
        motion += Math.hypot(dx, dy) + 1;
      }

      // Chain trailing symbiote beads smoothly behind the main drop
      let prevX = this.cursorOrb.x;
      let prevY = this.cursorOrb.y;
      for (let i = 0; i < this.trail.length; i++) {
        const node = this.trail[i];
        const ease = 0.42 - i * 0.045;
        node.x += (prevX - node.x) * ease;
        node.y += (prevY - node.y) * ease;
        prevX = node.x;
        prevY = node.y;
      }

      // Tendrils connecting cursor orb <-> Hero Name letters (Obsidian in light mode, crisp Chrome-White in dark mode)
      const isDark = document.documentElement.dataset.theme === 'dark';
      const venomFill = isDark ? '#f8fafc' : '#06070c';
      const sheenFill = isDark ? 'rgba(99, 102, 241, 0.55)' : 'rgba(255, 255, 255, 0.55)';
      const reachLimit = this.config.maxReach;
      ctx.fillStyle = venomFill;

      for (let i = 0; i < this.letterNodes.length; i++) {
        const letter = this.letterNodes[i];
        const dx = this.cursorOrb.x - letter.cx;
        const dy = this.cursorOrb.y - letter.cy;
        const dist = Math.hypot(dx, dy);

        if (this.active && dist < reachLimit) {
          const pull = Math.pow(1 - dist / reachLimit, 1.35);
          const targetOx = (dx / Math.max(1, dist)) * this.config.letterPull * pull;
          const targetOy = (dy / Math.max(1, dist)) * this.config.letterPull * pull;
          letter.ox += (targetOx - letter.ox) * 0.22;
          letter.oy += (targetOy - letter.oy) * 0.22;
          letter.el.classList.add('is-venom-hot');

          // Organic symbiote tendril bridge from letter -> cursor
          const lx = letter.cx + letter.ox;
          const ly = letter.cy + letter.oy;
          const nx = -(dy / Math.max(1, dist));
          const ny = dx / Math.max(1, dist);
          const wobble = Math.sin(t * 9 + letter.phase) * 5 * (1 - pull * 0.5);
          const midX = (lx + this.cursorOrb.x) * 0.5 + nx * wobble;
          const midY = (ly + this.cursorOrb.y) * 0.5 + ny * wobble;
          const rootR = 4.5 + pull * 6.5;
          const midR = 1.6 + pull * 2.8;

          ctx.beginPath();
          ctx.arc(lx, ly, rootR, 0, Math.PI * 2);
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(lx + nx * rootR * 0.72, ly + ny * rootR * 0.72);
          ctx.quadraticCurveTo(midX + nx * midR, midY + ny * midR, this.cursorOrb.x, this.cursorOrb.y);
          ctx.quadraticCurveTo(midX - nx * midR, midY - ny * midR, lx - nx * rootR * 0.72, ly - ny * rootR * 0.72);
          ctx.closePath();
          ctx.fill();

          motion += 1;
        } else {
          letter.ox *= 0.84;
          letter.oy *= 0.84;
          letter.el.classList.remove('is-venom-hot');
        }

        if (Math.abs(letter.ox) > 0.08 || Math.abs(letter.oy) > 0.08) {
          letter.el.style.transform = `translate3d(${letter.ox.toFixed(2)}px, ${letter.oy.toFixed(2)}px, 0)`;
          motion += Math.abs(letter.ox) + Math.abs(letter.oy);
        } else if (letter.el.style.transform) {
          letter.el.style.transform = '';
        }
      }

      if (this.active && this.cursorOrb.x > -50) {
        const radiusBoost = this.insideName ? 13.5 : 9.5;
        // Symbiote goo cluster under cursor
        for (let i = this.trail.length - 1; i >= 0; i--) {
          const bead = this.trail[i];
          const r = this.insideName ? bead.r * 1.25 : bead.r;
          ctx.beginPath();
          ctx.arc(bead.x, bead.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(this.cursorOrb.x, this.cursorOrb.y, radiusBoost, 0, Math.PI * 2);
        ctx.fill();

        // Crisp liquid specular dot (rendered sharp on top of symbiote drop)
        ctx.beginPath();
        ctx.arc(this.cursorOrb.x - radiusBoost * 0.3, this.cursorOrb.y - radiusBoost * 0.3, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = sheenFill;
        ctx.fill();
      }

      ctx.restore();
      return this.active || motion > 0.2;
    }

    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this.io) this.io.disconnect();
      if (this.hero) {
        this.hero.removeEventListener('pointermove', this._onMove);
        this.hero.removeEventListener('pointerleave', this._onLeave);
      }
      if (this.nameEl) this.nameEl.removeEventListener('click', this._onNameClick);
      window.removeEventListener('resize', this._onResize);
    }
  }

  global.PortfolioEffects = global.PortfolioEffects || {};
  global.PortfolioEffects.VenomCursor = VenomCursor;
})(window);
