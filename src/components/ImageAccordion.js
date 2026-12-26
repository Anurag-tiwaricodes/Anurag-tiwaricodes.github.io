/**
 * ImageAccordion — Expand, Squeeze & Blur Showcase Cards
 * Idle: equal widths, sharp and unblurred.
 * Active (hover on desktop / tap on mobile): card stretches wide while siblings squeeze narrow
 * and blur (`filter: blur(5px)`), revealing title, stack, and CTA over a smooth bottom scrim.
 */
(function (global) {
  'use strict';

  /* ================= CONFIG (Swap highlight cards & images here) ================= */
  const DEFAULT_CONFIG = {
    cards: [],
    onAction: null,
  };

  class ImageAccordion {
    constructor(container, userConfig = {}) {
      this.container = typeof container === 'string' ? document.querySelector(container) : container;
      if (!this.container) return;

      this.config = { ...DEFAULT_CONFIG, ...userConfig };
      this.activeIndex = -1;
      this.isTouchMode = window.matchMedia('(hover: none)').matches;

      this._initDOM();
      this._bindEvents();
    }

    _initDOM() {
      this.container.classList.add('ia-row');
      this.container.innerHTML = '';

      this.cardEls = this.config.cards.map((card, idx) => {
        const el = document.createElement('article');
        el.className = 'ia-card';
        el.tabIndex = 0;
        el.setAttribute('data-ia-index', String(idx));
        el.setAttribute('aria-label', `${card.title} — ${card.subtitle}`);
        el.innerHTML = `
          <img class="ia-img" src="${card.image}" alt="${card.title}" loading="lazy" />
          <div class="ia-scrim" aria-hidden="true"></div>
          <span class="ia-pill">${card.tag || ''}</span>
          <div class="ia-content">
            <span class="ia-kicker">${card.kicker || ''}</span>
            <h3>${card.title}</h3>
            <p>${card.subtitle}</p>
            <div class="ia-meta">
              <span class="ia-stack">${card.stack || ''}</span>
              ${card.href ? `<a class="ia-link" href="${card.href}" target="_blank" rel="noopener">Open ↗</a>` : ''}
            </div>
          </div>
        `;
        this.container.appendChild(el);
        return el;
      });
    }

    _setActive(index) {
      this.activeIndex = index;
      const hasActive = index >= 0;
      this.container.classList.toggle('has-active', hasActive);
      this.cardEls.forEach((el, i) => {
        el.classList.toggle('is-active', i === index);
        el.classList.toggle('is-sibling', hasActive && i !== index);
      });
    }

    _bindEvents() {
      this._onContainerLeave = () => {
        if (!this.isTouchMode) this._setActive(-1);
      };
      this.container.addEventListener('mouseleave', this._onContainerLeave);

      this.cardEls.forEach((el, idx) => {
        el.addEventListener('mouseenter', () => {
          if (!this.isTouchMode) this._setActive(idx);
        });
        el.addEventListener('focus', () => this._setActive(idx));
        el.addEventListener('blur', e => {
          if (!this.container.contains(e.relatedTarget)) {
            this._setActive(-1);
          }
        });
        el.addEventListener('click', e => {
          if (e.target.closest('.ia-link')) return;
          if (this.isTouchMode || window.innerWidth <= 900) {
            this._setActive(this.activeIndex === idx ? -1 : idx);
          } else if (typeof this.config.onAction === 'function') {
            this.config.onAction(this.config.cards[idx]);
          }
        });
      });
    }

    destroy() {
      this.container.removeEventListener('mouseleave', this._onContainerLeave);
    }
  }

  global.PortfolioEffects = global.PortfolioEffects || {};
  global.PortfolioEffects.ImageAccordion = ImageAccordion;
})(window);
