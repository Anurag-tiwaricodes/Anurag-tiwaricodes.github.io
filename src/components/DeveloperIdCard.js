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
                <div><span>Hackathons</span><strong>Protothon #1 (Bosscoder)</strong></div>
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
                <div><span>Recognitions</span><strong>Protothon #1 (Bosscoder) · Techashy (IIIT-K) · WoCS L2×4</strong></div>
                <div><span>Languages</span><strong>English · Hindi · Russian · Japanese</strong></div>
              </div>

              <div class="idcard-back-actions">
                <button class="btn primary small" id="idCopyEmailBtn" type="button">Copy Email</button>
                <a class="btn ghost small" href="${this.config.resumeHref}" target="_blank" rel="noopener">Resume PDF ↗</a>
                <a class="btn ghost small" href="https://github.com/Anurag-tiwaricodes" target="_blank" rel="noopener"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5A11.5 11.5 0 0 0 .5 12a11.5 11.5 0 0 0 7.9 10.9c.6.1.8-.2.8-.5v-2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.6 1.6.2 2.8.1 3.1.7.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.2c0 .3.2.6.8.5A11.5 11.5 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5z"/></svg> GitHub</a>
                <a class="btn ghost small" href="https://www.linkedin.com/in/anurag-tiwari-2b1913427/" target="_blank" rel="noopener"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.4 20.4h-3.5v-5.6c0-1.3 0-3-1.9-3s-2.1 1.4-2.1 2.9v5.7H9.4V9h3.4v1.6c.5-.9 1.6-1.9 3.4-1.9 3.6 0 4.2 2.4 4.2 5.4v6.3zM5.4 7.4a2 2 0 1 1 0-4.1 2 2 0 0 1 0 4.1zM7.2 20.4H3.7V9h3.5v11.4z"/></svg> LinkedIn</a>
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
