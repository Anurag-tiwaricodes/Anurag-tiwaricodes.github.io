/**
 * DeveloperIdCard — Tactile Interactive 3D Tilt & Flip Developer ID Pass
 * Features lanyard clip header, holographic foil glare tracking, photo + credentials on front,
 * and click-to-flip 3D back face with quick contact, GitHub/LinkedIn, languages & Resume PDF.
 */
(function (global) {
  'use strict';

  const DEFAULT_CONFIG = {
    photoSrc: 'profile.jpg',
    email: 'anurag18.05tiwari@gmail.com',
    resumeHref: 'resume.pdf',
    onCopyEmail: null,
  };

  class DeveloperIdCard {
    constructor(mount, userConfig = {}) {
      this.mount = typeof mount === 'string' ? document.querySelector(mount) : mount;
      if (!this.mount) return;

      this.config = { ...DEFAULT_CONFIG, ...userConfig };
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.flipped = false;

      this._initDOM();
      this._bindEvents();
    }

    _initDOM() {
      this.mount.classList.add('idcard-stage');
      this.mount.innerHTML = `
        <div class="idcard-lanyard" aria-hidden="true">
          <div class="idcard-strap"></div>
          <div class="idcard-clip"></div>
        </div>

        <div class="idcard-scene">
          <div class="idcard-card" id="idCardFlip" role="button" tabindex="0" aria-pressed="false" aria-label="Anurag Tiwari Developer ID Card — click to flip">
            <div class="idcard-face idcard-front">
              <div class="idcard-glare" aria-hidden="true"></div>
              <div class="idcard-slot" aria-hidden="true"></div>

              <div class="idcard-toprow">
                <span class="idcard-org">DEV PASS // BLR-30</span>
                <span class="idcard-serial">ID #AT-2030</span>
              </div>

              <div class="idcard-profile">
                <div class="idcard-photo-wrap">
                  <img src="${this.config.photoSrc}" alt="Anurag Tiwari ID photo" loading="lazy" />
                  <span class="idcard-verified" title="Open-source contributor">✓</span>
                </div>
                <div class="idcard-identity">
                  <h3>Anurag Tiwari</h3>
                  <p class="idcard-role">Frontend Developer</p>
                  <p class="idcard-sub">Open-Source Contributor · 15+ PRs</p>
                </div>
              </div>

              <div class="idcard-meta-grid">
                <div><span>Education</span><strong>B.Tech CSE (AI &amp; ML) · '30</strong></div>
                <div><span>Institute</span><strong>Bosscoder (SVYASA)</strong></div>
                <div><span>Hackathons</span><strong>Protothon #1 · IIIT Kottayam</strong></div>
                <div><span>Location</span><strong>Bangalore, India</strong></div>
              </div>

              <div class="idcard-foot">
                <div class="idcard-barcode" aria-hidden="true">
                  <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
                </div>
                <span class="idcard-flip-hint">Click card to flip ↻</span>
              </div>
            </div>

            <div class="idcard-face idcard-back">
              <div class="idcard-glare" aria-hidden="true"></div>
              <div class="idcard-slot" aria-hidden="true"></div>

              <div class="idcard-toprow">
                <span class="idcard-org">VERIFIED CREDENTIALS</span>
                <span class="idcard-flip-hint">Front ↻</span>
              </div>

              <div class="idcard-back-rows">
                <div><span>Core Craft</span><strong>HTML5 · CSS3 · JS · UI/UX · Git</strong></div>
                <div><span>Workflow Stack</span><strong>React · Next.js · Tailwind · Three.js</strong></div>
                <div><span>Flagship OSS</span><strong>checkstyle (#23537) · mitmproxy (#8694)</strong></div>
                <div><span>Recognitions</span><strong>WoCS Level-2 × 4 · Claude Code 101</strong></div>
                <div><span>Languages</span><strong>English · Hindi · Russian · Japanese</strong></div>
              </div>

              <div class="idcard-back-actions">
                <button class="btn primary small" id="idCopyEmailBtn" type="button">Copy Email</button>
                <a class="btn ghost small" href="${this.config.resumeHref}" target="_blank" rel="noopener">Resume PDF ↗</a>
                <a class="btn ghost small" href="https://github.com/Anurag-tiwaricodes" target="_blank" rel="noopener">GitHub ↗</a>
                <a class="btn ghost small" href="https://www.linkedin.com/in/anurag-tiwari-2b1913427/" target="_blank" rel="noopener">LinkedIn ↗</a>
              </div>
            </div>
          </div>
        </div>
      `;

      this.card = this.mount.querySelector('#idCardFlip');
      this.glares = this.mount.querySelectorAll('.idcard-glare');
      this.copyBtn = this.mount.querySelector('#idCopyEmailBtn');
    }

    _bindEvents() {
      if (!this.card) return;

      this._onMove = e => {
        if (this.reducedMotion) return;
        const r = this.card.getBoundingClientRect();
        const px = (e.clientX - r.left) / Math.max(1, r.width);
        const py = (e.clientY - r.top) / Math.max(1, r.height);
        const rx = (0.5 - py) * 14;
        const ry = (px - 0.5) * 16;
        const baseY = this.flipped ? 180 : 0;
        this.card.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${(baseY + ry).toFixed(2)}deg)`;
        this.glares.forEach(g => {
          g.style.background = `radial-gradient(280px circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255,255,255,0.22), transparent 60%)`;
        });
      };

      this._onLeave = () => {
        const baseY = this.flipped ? 180 : 0;
        this.card.style.transform = `rotateX(0deg) rotateY(${baseY}deg)`;
        this.glares.forEach(g => {
          g.style.background = '';
        });
      };

      const toggleFlip = e => {
        if (e.target.closest('a, button:not(#idCardFlip)')) return;
        this.flipped = !this.flipped;
        this.card.classList.toggle('is-flipped', this.flipped);
        this.card.setAttribute('aria-pressed', String(this.flipped));
        const baseY = this.flipped ? 180 : 0;
        this.card.style.transform = `rotateX(0deg) rotateY(${baseY}deg)`;
      };

      this.card.addEventListener('pointermove', this._onMove, { passive: true });
      this.card.addEventListener('pointerleave', this._onLeave);
      this.card.addEventListener('click', toggleFlip);
      this.card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleFlip(e);
        }
      });

      if (this.copyBtn) {
        this.copyBtn.addEventListener('click', e => {
          e.stopPropagation();
          if (typeof this.config.onCopyEmail === 'function') {
            this.config.onCopyEmail();
          }
        });
      }
    }

    destroy() {
      if (this.card) {
        this.card.removeEventListener('pointermove', this._onMove);
        this.card.removeEventListener('pointerleave', this._onLeave);
      }
    }
  }

  global.PortfolioEffects = global.PortfolioEffects || {};
  global.PortfolioEffects.DeveloperIdCard = DeveloperIdCard;
})(window);
