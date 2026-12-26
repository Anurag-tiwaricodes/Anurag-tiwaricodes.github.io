/**
 * VenomButton — Glossy Obsidian Symbiote Tendril CTA
 * Features an oversized cursor proximity zone, spring-physics dark tendrils & droplets
 * reaching toward the cursor, elastic snap recoil, and STRICT cursor: default !important.
 */
(function (global) {
  'use strict';

  /* ================= CONFIG (Adjust tendril physics & thresholds) ================= */
  const DEFAULT_CONFIG = {
    label: "let's collaborate",
    href: '#contact',
    proximityMargin: 54,     // Invisible tendril zone extending past the pill edges (px)
    snapDistance: 92,        // Pull distance before tendrils thin and snap back
    tendrilCount: 8,         // Number of organic anchor roots around the pill
    dropletCount: 10,        // Orbiting dark symbiote droplets
    springTension: 0.16,
    springFriction: 0.72,
    onClick: null,
  };

  class VenomButton {
    constructor(mount, userConfig = {}) {
      this.mount = typeof mount === 'string' ? document.querySelector(mount) : mount;
      if (!this.mount) return;

      this.config = { ...DEFAULT_CONFIG, ...userConfig };
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.isVisible = true;
      this.rafId = null;

      this.pointer = { x: 0, y: 0, inside: false, latched: false };
      this.tendrils = [];
      this.droplets = [];
      this.btnBox = { x: 0, y: 0, w: 180, h: 48 };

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
      // Critical requirement: keep native arrow cursor at all times
      this.zone.style.setProperty('cursor', 'default', 'important');

      this.hitZone = document.createElement('div');
      this.hitZone.className = 'venom-hit';
      // Keep direct hit-zone tight so neighboring buttons/social links are never occluded;
      // full 54px proximity reach is handled passively via window pointer tracking.
      this.hitZone.style.inset = '-14px -18px';
      this.hitZone.style.setProperty('cursor', 'default', 'important');

      this.canvas = document.createElement('canvas');
      this.canvas.className = 'venom-canvas';
      this.canvas.style.inset = `-${m}px`;
      this.canvas.style.width = `calc(100% + ${m * 2}px)`;
      this.canvas.style.height = `calc(100% + ${m * 2}px)`;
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
          thickness: 4.8 + (i % 3) * 1.4,
          wobblePhase: i * 1.37,
          snapped: false,
        });
      }

      for (let i = 0; i < this.config.dropletCount; i++) {
        this.droplets.push({
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          r: 2 + (i % 3) * 1.1,
          phase: i * 0.85,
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
      this.zoneW = Math.max(100, cRect.width);
      this.zoneH = Math.max(60, cRect.height);
      this.canvas.width = Math.round(this.zoneW * dpr);
      this.canvas.height = Math.round(this.zoneH * dpr);

      this.btnBox = {
        x: bRect.left - cRect.left,
        y: bRect.top - cRect.top,
        w: bRect.width,
        h: bRect.height,
        cx: bRect.left - cRect.left + bRect.width / 2,
        cy: bRect.top - cRect.top + bRect.height / 2,
      };
    }

    _bindEvents() {
      this._onWindowMove = e => {
        if (this.reducedMotion || !this.isVisible) return;
        const rect = this.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const overSiblingLink = e.target && e.target.closest && e.target.closest('a, button') && !this.zone.contains(e.target);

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
      const rx = w * 0.44;
      const ry = r - 2;
      const cx = x + w * 0.5;
      const cy = y + r;
      const px = cx + Math.cos(angle) * rx;
      const py = cy + Math.sin(angle) * ry;
      const edge = this._closestPointOnPill(px, py);
      const seatDepth = Math.min(10, Math.max(4, r * 0.44));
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

    _updateAndDraw(t) {
      if (!this.ctx) return false;
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.zoneW, this.zoneH);

      const closest = this._closestPointOnPill(this.pointer.x, this.pointer.y);
      const canLatch = this.pointer.inside && closest.distOutside < this.config.snapDistance;
      this.pointer.latched = canLatch;

      let totalMotion = 0;

      // Draw dark viscous symbiote tendrils
      ctx.fillStyle = '#07080d';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 0.8;

      for (let i = 0; i < this.tendrils.length; i++) {
        const td = this.tendrils[i];
        const anchor = this._anchorOnPill(td.angle);
        const dxToCursor = this.pointer.x - anchor.x;
        const dyToCursor = this.pointer.y - anchor.y;
        const dist = Math.hypot(dxToCursor, dyToCursor);
        const dot = (dxToCursor * anchor.nx + dyToCursor * anchor.ny) / Math.max(1, dist);

        let targetX = anchor.x;
        let targetY = anchor.y;

        if (canLatch && closest.distOutside > 1 && dist < this.config.snapDistance + 42 && dot > 0.14) {
          const pull = Math.max(0.28, 1 - dist / (this.config.snapDistance + 48));
          const wobble = Math.sin(t * 7 + td.wobblePhase) * 3.2;
          targetX = anchor.x + dxToCursor * (0.68 + pull * 0.32) + wobble * -anchor.ny;
          targetY = anchor.y + dyToCursor * (0.68 + pull * 0.32) + wobble * anchor.nx;
        } else if (canLatch && closest.distOutside <= 1) {
          const edgeProximity = Math.max(0, 1 - dist / Math.max(36, this.btnBox.w * 0.45));
          if (edgeProximity > 0.25) {
            const reachOut = anchor.seatDepth + 9 + edgeProximity * 10 + Math.sin(t * 6 + td.wobblePhase) * 2.5;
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

        if (reach > anchor.seatDepth + 1.5) {
          const dirX = (td.tipX - anchor.x) / reach;
          const dirY = (td.tipY - anchor.y) / reach;
          const perpX = -dirY;
          const perpY = dirX;
          const baseHalf = td.thickness * (1 + Math.min(0.45, reach / 80));
          const tipRadius = Math.max(1.4, td.thickness * 0.34 - reach * 0.015);
          const midX = (anchor.x + td.tipX) * 0.5 + Math.sin(t * 6 + td.wobblePhase) * 3 * perpX;
          const midY = (anchor.y + td.tipY) * 0.5 + Math.sin(t * 6 + td.wobblePhase) * 3 * perpY;

          ctx.beginPath();
          ctx.moveTo(anchor.x + perpX * baseHalf, anchor.y + perpY * baseHalf);
          ctx.quadraticCurveTo(midX + perpX * (baseHalf * 0.25), midY + perpY * (baseHalf * 0.25), td.tipX + perpX * tipRadius, td.tipY + perpY * tipRadius);
          ctx.arc(td.tipX, td.tipY, tipRadius, Math.atan2(perpY, perpX), Math.atan2(-perpY, -perpX), true);
          ctx.quadraticCurveTo(midX - perpX * (baseHalf * 0.25), midY - perpY * (baseHalf * 0.25), anchor.x - perpX * baseHalf, anchor.y - perpY * baseHalf);
          ctx.closePath();
          ctx.fill();

          // Subtle glossy rim highlight along stretched tendril edge
          ctx.beginPath();
          ctx.moveTo(anchor.x + perpX * (baseHalf * 0.55), anchor.y + perpY * (baseHalf * 0.55));
          ctx.quadraticCurveTo(midX + perpX * (baseHalf * 0.16), midY + perpY * (baseHalf * 0.16), td.tipX, td.tipY);
          ctx.stroke();
        }
      }

      // Organic droplets detaching & snapping around the cursor tip
      for (let i = 0; i < this.droplets.length; i++) {
        const d = this.droplets[i];
        const targetActive = canLatch ? 1 : 0;
        d.active += (targetActive - d.active) * 0.14;
        const orbitA = t * 2.4 + d.phase;
        const tx = canLatch
          ? this.pointer.x + Math.cos(orbitA) * (8 + (i % 3) * 5)
          : closest.x;
        const ty = canLatch
          ? this.pointer.y + Math.sin(orbitA) * (8 + (i % 3) * 5)
          : closest.y;

        if (!d.x && !d.y) {
          d.x = closest.x;
          d.y = closest.y;
        }
        d.vx = (d.vx + (tx - d.x) * 0.13) * 0.76;
        d.vy = (d.vy + (ty - d.y) * 0.13) * 0.76;
        d.x += d.vx;
        d.y += d.vy;

        if (d.active > 0.06) {
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r * d.active, 0, Math.PI * 2);
          ctx.fillStyle = '#07080d';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(d.x - d.r * 0.28, d.y - d.r * 0.28, Math.max(0.5, d.r * 0.32 * d.active), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.fill();
          totalMotion += 1;
        }
      }

      ctx.restore();
      return canLatch || totalMotion > 0.35;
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
