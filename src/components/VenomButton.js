/**
 * VenomButton — Liquid Obsidian Symbiote Tendril CTA
 * SVG gooey metaball filter + spring-physics symbiote tendrils & droplets that ooze
 * toward the cursor arrow and snap back elastically. Keeps strict `cursor: default !important`.
 */
(function (global) {
  'use strict';

  const DEFAULT_CONFIG = {
    label: "let's collaborate",
    href: '#contact',
    proximityMargin: 66,
    snapDistance: 108,
    tendrilCount: 10,
    dropletCount: 12,
    springTension: 0.17,
    springFriction: 0.72,
    onClick: null,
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

  class VenomButton {
    constructor(mount, userConfig = {}) {
      this.mount = typeof mount === 'string' ? document.querySelector(mount) : mount;
      if (!this.mount) return;

      this.config = { ...DEFAULT_CONFIG, ...userConfig };
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.isVisible = true;
      this.rafId = null;

      this.pointer = { x: 0, y: 0, inside: false, latched: false };
      this.latchAmount = 0;
      this.tendrils = [];
      this.droplets = [];
      this.btnBox = { x: 0, y: 0, w: 180, h: 48, cx: 90, cy: 24 };

      ensureGooFilter();
      this._initDOM();
      this._initGeometry();
      this._initObserver();
      this._bindEvents();
      this._measure();
    }

    _initDOM() {
      const m = this.config.proximityMargin;
      this.zone = document.createElement('div');
      this.zone.className = 'venom-zone';
      this.zone.style.setProperty('cursor', 'default', 'important');

      this.hitZone = document.createElement('div');
      this.hitZone.className = 'venom-hit';
      this.hitZone.style.inset = '-16px -22px';
      this.hitZone.style.setProperty('cursor', 'default', 'important');

      this.canvas = document.createElement('canvas');
      this.canvas.className = 'venom-canvas';
      this.canvas.style.inset = `-${m}px`;
      this.canvas.style.width = `calc(100% + ${m * 2}px)`;
      this.canvas.style.height = `calc(100% + ${m * 2}px)`;
      this.canvas.style.filter = 'url(#venomGooFilter)';
      this.canvas.setAttribute('aria-hidden', 'true');
      this.canvas.style.setProperty('cursor', 'default', 'important');

      const tag = this.config.href ? 'a' : 'button';
      this.btn = document.createElement(tag);
      this.btn.className = 'venom-btn';
      if (tag === 'a') {
        this.btn.href = this.config.href;
      } else {
        this.btn.type = 'button';
      }
      this.btn.style.setProperty('cursor', 'default', 'important');

      const gloss = document.createElement('span');
      gloss.className = 'venom-gloss';
      gloss.setAttribute('aria-hidden', 'true');

      const textSpan = document.createElement('span');
      textSpan.className = 'venom-label';
      textSpan.textContent = this.config.label;
      textSpan.style.setProperty('cursor', 'default', 'important');

      this.btn.appendChild(gloss);
      this.btn.appendChild(textSpan);

      this.zone.appendChild(this.hitZone);
      this.zone.appendChild(this.canvas);
      this.zone.appendChild(this.btn);
      this.mount.innerHTML = '';
      this.mount.appendChild(this.zone);
      this.ctx = this.canvas.getContext('2d');
    }

    _initGeometry() {
      for (let i = 0; i < this.config.tendrilCount; i++) {
        const angle = (i / this.config.tendrilCount) * Math.PI * 2;
        this.tendrils.push({
          angle,
          tipX: 0,
          tipY: 0,
          vx: 0,
          vy: 0,
          thickness: 6.2 + (i % 3) * 1.9,
          wobblePhase: i * 1.41,
        });
      }

      for (let i = 0; i < this.config.dropletCount; i++) {
        this.droplets.push({
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          r: 3.2 + (i % 4) * 1.35,
          phase: i * 0.78,
          active: 0,
        });
      }
    }

    _initObserver() {
      if (!('IntersectionObserver' in window)) return;
      this.io = new IntersectionObserver(
        entries => {
          this.isVisible = entries[0].isIntersecting;
          if (!this.isVisible) {
            this.pointer.inside = false;
            this.pointer.latched = false;
            if (this.rafId) {
              cancelAnimationFrame(this.rafId);
              this.rafId = null;
            }
          } else {
            this._measure();
            this._ensureLoop();
          }
        },
        { threshold: 0.05 }
      );
      this.io.observe(this.zone);
    }

    _measure() {
      const cRect = this.canvas.getBoundingClientRect();
      const bRect = this.btn.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.dpr = dpr;
      this.zoneW = Math.max(120, cRect.width);
      this.zoneH = Math.max(80, cRect.height);
      this.canvas.width = Math.round(this.zoneW * dpr);
      this.canvas.height = Math.round(this.zoneH * dpr);

      this.btnBox = {
        x: bRect.left - cRect.left,
        y: bRect.top - cRect.top,
        w: bRect.width,
        h: bRect.height,
        cx: bRect.left - cRect.left + bRect.width * 0.5,
        cy: bRect.top - cRect.top + bRect.height * 0.5,
      };
    }

    _bindEvents() {
      this._onWindowMove = e => {
        if (this.reducedMotion || !this.isVisible) return;
        const rect = this.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const overSiblingLink =
          e.target && e.target.closest && e.target.closest('a, button') && !this.zone.contains(e.target);

        if (!overSiblingLink && x >= 0 && x <= rect.width && y >= 0 && y <= rect.height) {
          this.pointer.x = x;
          this.pointer.y = y;
          this.pointer.inside = true;
          this._ensureLoop();
        } else if (this.pointer.inside) {
          this.pointer.inside = false;
          this.pointer.latched = false;
        }
      };

      this._onLeave = () => {
        this.pointer.inside = false;
        this.pointer.latched = false;
      };

      this._onResize = () => this._measure();
      this._onScroll = () => {
        if (this.pointer.inside) {
          this.pointer.inside = false;
          this.pointer.latched = false;
        }
      };

      this._onClick = e => {
        if (typeof this.config.onClick === 'function') {
          e.preventDefault();
          this.config.onClick(e);
        }
      };

      window.addEventListener('pointermove', this._onWindowMove, { passive: true });
      window.addEventListener('scroll', this._onScroll, { passive: true });
      this.hitZone.addEventListener('pointerenter', () => this._measure(), { passive: true });
      document.addEventListener('pointerleave', this._onLeave);
      this.btn.addEventListener('click', this._onClick);
      window.addEventListener('resize', this._onResize, { passive: true });
    }

    _closestPointOnPill(px, py) {
      const { x, y, w, h } = this.btnBox;
      const r = h * 0.5;
      const leftC = x + r;
      const rightC = x + w - r;
      const cy = y + r;
      const clampedX = Math.max(leftC, Math.min(rightC, px));
      const dx = px - clampedX;
      const dy = py - cy;
      const len = Math.hypot(dx, dy) || 1;
      return {
        x: clampedX + (dx / len) * (r - 2),
        y: cy + (dy / len) * (r - 2),
        nx: dx / len,
        ny: dy / len,
        distOutside: Math.max(0, len - r),
      };
    }

    _anchorOnPill(angle) {
      const { x, y, w, h } = this.btnBox;
      const r = h * 0.5;
      const rx = w * 0.45;
      const ry = r - 2;
      const cx = x + w * 0.5;
      const cy = y + r;
      const px = cx + Math.cos(angle) * rx;
      const py = cy + Math.sin(angle) * ry;
      const edge = this._closestPointOnPill(px, py);
      const seatDepth = Math.min(11, Math.max(4, r * 0.46));
      return {
        x: edge.x - edge.nx * seatDepth,
        y: edge.y - edge.ny * seatDepth,
        nx: edge.nx,
        ny: edge.ny,
        seatDepth,
      };
    }

    _ensureLoop() {
      if (this.rafId || this.reducedMotion || !this.isVisible) return;
      const tick = now => {
        const active = this._updateAndDraw(now * 0.001);
        if (active && this.isVisible && !this.reducedMotion) {
          this.rafId = requestAnimationFrame(tick);
        } else {
          this.rafId = null;
          if (!active && this.ctx) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
          }
        }
      };
      this.rafId = requestAnimationFrame(tick);
    }

    _drawRoundedPillMask(ctx) {
      // Invisible anchor core matching pill geometry inside goo canvas so tendrils fuse smoothly into pill rim
      const { x, y, w, h } = this.btnBox;
      const inset = 3;
      const px = x + inset;
      const py = y + inset;
      const pw = Math.max(20, w - inset * 2);
      const ph = Math.max(16, h - inset * 2);
      const pr = ph * 0.5;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(px, py, pw, ph, pr) : ctx.rect(px, py, pw, ph);
      ctx.fill();
    }

    _updateAndDraw(t) {
      if (!this.ctx) return false;
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.zoneW, this.zoneH);

      const closest = this._closestPointOnPill(this.pointer.x, this.pointer.y);
      const canLatch = this.pointer.inside && closest.distOutside < this.config.snapDistance;
      this.pointer.latched = canLatch;
      this.latchAmount += ((canLatch ? 1 : 0) - this.latchAmount) * 0.18;

      let totalMotion = 0;

      const isDark = document.documentElement.dataset.theme === 'dark';
      const symbioteFill = isDark ? '#f8fafc' : '#06070c';
      const dropSheen = isDark ? 'rgba(99, 102, 241, 0.55)' : 'rgba(255, 255, 255, 0.5)';

      ctx.fillStyle = symbioteFill;
      if (this.latchAmount > 0.05) {
        this._drawRoundedPillMask(ctx);
      }

      // 1. Viscous symbiote tendril bridges
      for (let i = 0; i < this.tendrils.length; i++) {
        const td = this.tendrils[i];
        const anchor = this._anchorOnPill(td.angle);
        const dxToCursor = this.pointer.x - anchor.x;
        const dyToCursor = this.pointer.y - anchor.y;
        const dist = Math.hypot(dxToCursor, dyToCursor);
        const dot = (dxToCursor * anchor.nx + dyToCursor * anchor.ny) / Math.max(1, dist);

        let targetX = anchor.x;
        let targetY = anchor.y;

        if (canLatch && closest.distOutside > 1 && dist < this.config.snapDistance + 52 && dot > 0.08) {
          const pull = Math.max(0.32, 1 - dist / (this.config.snapDistance + 58));
          const wobble = Math.sin(t * 7.5 + td.wobblePhase) * 4.2;
          targetX = anchor.x + dxToCursor * (0.72 + pull * 0.28) + wobble * -anchor.ny;
          targetY = anchor.y + dyToCursor * (0.72 + pull * 0.28) + wobble * anchor.nx;
        } else if (canLatch && closest.distOutside <= 1) {
          const edgeProximity = Math.max(0, 1 - dist / Math.max(42, this.btnBox.w * 0.48));
          if (edgeProximity > 0.18) {
            const reachOut = anchor.seatDepth + 14 + edgeProximity * 16 + Math.sin(t * 6.5 + td.wobblePhase) * 3.5;
            targetX = anchor.x + anchor.nx * reachOut;
            targetY = anchor.y + anchor.ny * reachOut;
          }
        }

        if (!td.tipX && !td.tipY) {
          td.tipX = anchor.x;
          td.tipY = anchor.y;
        }

        const ax = (targetX - td.tipX) * this.config.springTension;
        const ay = (targetY - td.tipY) * this.config.springTension;
        td.vx = (td.vx + ax) * this.config.springFriction;
        td.vy = (td.vy + ay) * this.config.springFriction;
        td.tipX += td.vx;
        td.tipY += td.vy;

        const reach = Math.hypot(td.tipX - anchor.x, td.tipY - anchor.y);
        totalMotion += reach + Math.abs(td.vx) + Math.abs(td.vy);

        if (reach > anchor.seatDepth + 2) {
          const dirX = (td.tipX - anchor.x) / reach;
          const dirY = (td.tipY - anchor.y) / reach;
          const perpX = -dirY;
          const perpY = dirX;
          const baseHalf = td.thickness * (1 + Math.min(0.45, reach / 90));
          const tipRadius = Math.max(2.6, td.thickness * 0.48 - reach * 0.015);
          const midX = (anchor.x + td.tipX) * 0.5 + Math.sin(t * 6.5 + td.wobblePhase) * 4.5 * perpX;
          const midY = (anchor.y + td.tipY) * 0.5 + Math.sin(t * 6.5 + td.wobblePhase) * 4.5 * perpY;

          // Root flare dome for seamless metaball bridge
          ctx.beginPath();
          ctx.arc(anchor.x + dirX * (anchor.seatDepth * 0.65), anchor.y + dirY * (anchor.seatDepth * 0.65), baseHalf * 0.95, 0, Math.PI * 2);
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(anchor.x + perpX * baseHalf, anchor.y + perpY * baseHalf);
          ctx.quadraticCurveTo(midX + perpX * (baseHalf * 0.34), midY + perpY * (baseHalf * 0.34), td.tipX + perpX * tipRadius, td.tipY + perpY * tipRadius);
          ctx.arc(td.tipX, td.tipY, tipRadius, Math.atan2(perpY, perpX), Math.atan2(-perpY, -perpX), true);
          ctx.quadraticCurveTo(midX - perpX * (baseHalf * 0.34), midY - perpY * (baseHalf * 0.34), anchor.x - perpX * baseHalf, anchor.y - perpY * baseHalf);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 2. Cursor latch metaball orb (visible when cursor is outside pill in proximity)
      if (canLatch && closest.distOutside > 2) {
        const orbR = Math.max(4, 12.5 - closest.distOutside * 0.055);
        ctx.beginPath();
        ctx.arc(this.pointer.x, this.pointer.y, orbR, 0, Math.PI * 2);
        ctx.fillStyle = symbioteFill;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(this.pointer.x - orbR * 0.28, this.pointer.y - orbR * 0.28, Math.max(1.2, orbR * 0.26), 0, Math.PI * 2);
        ctx.fillStyle = dropSheen;
        ctx.fill();
      }

      // 3. Orbiting liquid droplets detaching around cursor
      for (let i = 0; i < this.droplets.length; i++) {
        const d = this.droplets[i];
        const targetActive = canLatch ? 1 : 0;
        d.active += (targetActive - d.active) * 0.16;
        const orbitA = t * 2.8 + d.phase;
        const spread = 10 + (i % 3) * 6;
        const tx = canLatch ? this.pointer.x + Math.cos(orbitA) * spread : closest.x;
        const ty = canLatch ? this.pointer.y + Math.sin(orbitA) * spread : closest.y;

        if (!d.x && !d.y) {
          d.x = closest.x;
          d.y = closest.y;
        }
        d.vx = (d.vx + (tx - d.x) * 0.15) * 0.74;
        d.vy = (d.vy + (ty - d.y) * 0.15) * 0.74;
        d.x += d.vx;
        d.y += d.vy;

        if (d.active > 0.06) {
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r * d.active, 0, Math.PI * 2);
          ctx.fillStyle = symbioteFill;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(d.x - d.r * 0.25, d.y - d.r * 0.25, Math.max(0.6, d.r * 0.28 * d.active), 0, Math.PI * 2);
          ctx.fillStyle = dropSheen;
          ctx.fill();
          totalMotion += 1;
        }
      }

      ctx.restore();
      return canLatch || totalMotion > 0.35 || this.latchAmount > 0.04;
    }

    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this.io) this.io.disconnect();
      window.removeEventListener('pointermove', this._onWindowMove);
      window.removeEventListener('scroll', this._onScroll);
      document.removeEventListener('pointerleave', this._onLeave);
      this.btn.removeEventListener('click', this._onClick);
      window.removeEventListener('resize', this._onResize);
    }
  }

  global.PortfolioEffects = global.PortfolioEffects || {};
  global.PortfolioEffects.VenomButton = VenomButton;
})(window);
