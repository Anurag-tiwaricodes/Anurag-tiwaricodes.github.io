/**
 * ParticlePortrait — Interactive 3D WebGL Point Cloud Portrait
 * Converts a portrait photo into thousands of depth-mapped 3D particles
 * with luminance-driven Z relief, ambient breathing, and spring cursor repulsion.
 */
(function (global) {
  'use strict';

  /* ================= CONFIG (Swap your own portrait here) ================= */
  const DEFAULT_CONFIG = {
    imageSrc: 'profile.jpg',
    desktopStep: 3,       // Lower = denser particles (~4,500-6,000 points)
    mobileStep: 5,        // Reduced particle density on smaller screens
    depthRelief: 0.42,    // Z-axis pop based on pixel brightness
    repelRadius: 0.34,    // Normalized 3D cursor repulsion radius
    repelStrength: 0.32,  // Repulsion displacement amplitude
    springStiffness: 0.085,
    springDamping: 0.80,
    pointSize: 3.1,
    accentMix: 0.28,      // Subtle indigo/cyan tint blend with natural portrait tones
  };

  class ParticlePortrait {
    constructor(container, userConfig = {}) {
      this.container = typeof container === 'string' ? document.querySelector(container) : container;
      if (!this.container) return;

      this.config = { ...DEFAULT_CONFIG, ...userConfig };
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.isMobile = window.matchMedia('(max-width: 768px)').matches;
      this.isVisible = true;
      this.rafId = null;
      this.pointer = { x: 99, y: 99, active: false };
      this.tilt = { x: 0, y: 0, targetX: 0, targetY: 0 };
      this.burstEnergy = 0;
      this.particles = null;
      this.count = 0;

      this._initDOM();
      this._initObserver();
      this._bindEvents();
      this._loadImageAndBuild();
    }

    _initDOM() {
      this.container.classList.add('pp-root');
      this.canvas = document.createElement('canvas');
      this.canvas.className = 'pp-canvas';
      this.canvas.setAttribute('aria-label', 'Interactive 3D particle portrait of Anurag Tiwari');
      this.container.innerHTML = '';
      this.container.appendChild(this.canvas);

      const overlay = document.createElement('div');
      overlay.className = 'pp-meta';
      overlay.innerHTML = '<span class="pp-badge"><span class="pp-dot"></span>Anurag Tiwari · Click or hover to burst</span>';
      this.container.appendChild(overlay);
      this.badgeEl = overlay.querySelector('.pp-badge');
    }

    _initObserver() {
      if (!('IntersectionObserver' in window)) return;
      this.io = new IntersectionObserver(
        entries => {
          const entry = entries[0];
          this.isVisible = entry.isIntersecting;
          if (this.isVisible && !this.rafId && this.count > 0 && !this.reducedMotion) {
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
      this._onPointerMove = e => {
        const rect = this.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
        this.pointer.x = nx;
        this.pointer.y = ny;
        this.pointer.active = true;
        this.tilt.targetY = nx * 0.14;
        this.tilt.targetX = -ny * 0.11;
      };

      this._onPointerDown = e => {
        if (this.reducedMotion || !this.count) return;
        const rect = this.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
        this.triggerBurst(nx, ny);
      };

      this._onPointerLeave = () => {
        this.pointer.active = false;
        this.pointer.x = 99;
        this.pointer.y = 99;
        this.tilt.targetX = 0;
        this.tilt.targetY = 0;
      };

      this._onResize = () => this._resizeCanvas();

      this.canvas.addEventListener('pointermove', this._onPointerMove, { passive: true });
      this.canvas.addEventListener('pointerdown', this._onPointerDown, { passive: true });
      this.canvas.addEventListener('pointerleave', this._onPointerLeave);
      window.addEventListener('resize', this._onResize, { passive: true });
    }

    _resizeCanvas() {
      const rect = this.container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(260, Math.floor(rect.width));
      const h = Math.max(300, Math.floor(rect.height));
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.dpr = dpr;
      this.width = w;
      this.height = h;
      if (this.gl) {
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      }
      if (this.reducedMotion && this.count > 0) {
        this._renderFrame(0);
      }
    }

    _loadImageAndBuild() {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const samples = this._sampleImage(img);
        this._buildRenderer(samples);
      };
      img.onerror = () => {
        const samples = this._buildProceduralSilhouette();
        this._buildRenderer(samples);
      };
      img.src = this.config.imageSrc;
    }

    _sampleImage(img) {
      const targetSize = this.isMobile ? 160 : 230;
      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const sw = Math.round(targetSize * Math.min(1, aspect));
      const sh = Math.round(targetSize / Math.max(1, 1 / aspect));

      const off = document.createElement('canvas');
      off.width = sw;
      off.height = sh;
      const ctx = off.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, sw, sh);

      let data;
      try {
        data = ctx.getImageData(0, 0, sw, sh).data;
      } catch (err) {
        return this._buildProceduralSilhouette();
      }

      const step = this.isMobile ? this.config.mobileStep : this.config.desktopStep;
      const pts = [];

      // Sample center-weighted portrait grid with background fade
      for (let y = 0; y < sh; y += step) {
        for (let x = 0; x < sw; x += step) {
          const i = (y * sw + x) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 30) continue;

          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const nx = (x / (sw - 1)) * 2 - 1;
          const ny = -((y / (sh - 1)) * 2 - 1);

          // Soft radial silhouette mask attenuating bright wall background into the dark frame
          const dist = Math.hypot(nx * 1.02, (ny + 0.05) * 0.9);
          if (dist > 0.98) continue;
          const edgeMask = Math.pow(Math.max(0, Math.min(1, (0.98 - dist) / 0.34)), 1.35);
          if (edgeMask < 0.1) continue;

          // Suppress bright neutral outer wall pixels while preserving face & hair detail
          const isOuterWall = dist > 0.62 && lum > 0.56;
          const wallFade = isOuterWall ? Math.max(0.08, 1 - (dist - 0.62) * 2.5) : 1.0;

          // Keep contrast crisp: blend portrait natural shading with indigo/cyan rim accent
          const mix = this.config.accentMix * (1 - lum * 0.45);
          const cr = (r / 255) * (1 - mix) + 0.48 * mix;
          const cg = (g / 255) * (1 - mix) + 0.54 * mix;
          const cb = (b / 255) * (1 - mix) + 0.98 * mix;

          // Brighter areas sit forward + subtle elliptical face depth
          const faceBowl = Math.max(0, 1 - dist * dist) * 0.2;
          const bz = (lum - 0.38) * this.config.depthRelief + faceBowl;

          pts.push({
            bx: nx * 0.84,
            by: ny * 0.84,
            bz,
            r: Math.min(1, cr * 1.1),
            g: Math.min(1, cg * 1.1),
            b: Math.min(1, cb * 1.14),
            alpha: (0.42 + lum * 0.58) * edgeMask * wallFade,
            phase: (x * 0.17 + y * 0.23) % (Math.PI * 2),
          });
        }
      }
      return pts;
    }

    _buildProceduralSilhouette() {
      const pts = [];
      const count = this.isMobile ? 1400 : 2800;
      for (let i = 0; i < count; i++) {
        const t = i / count;
        const angle = t * Math.PI * 60;
        const rad = Math.sqrt(t) * 0.72;
        const bx = Math.cos(angle) * rad;
        const by = Math.sin(angle) * rad;
        const bz = (1 - rad) * 0.32;
        pts.push({
          bx, by, bz,
          r: 0.5 + 0.3 * (1 - rad),
          g: 0.55 + 0.25 * (1 - rad),
          b: 0.98,
          alpha: 0.85 * (1 - rad * 0.6),
          phase: angle % (Math.PI * 2),
        });
      }
      return pts;
    }

    triggerBurst(nx = 0, ny = 0) {
      if (this.reducedMotion || !this.count) return;
      this.burstEnergy = 1.0;
      for (let i = 0; i < this.count; i++) {
        const idx = i * 3;
        const dx = this.currPos[idx] - nx;
        const dy = this.currPos[idx + 1] - ny;
        const dist = Math.max(0.06, Math.hypot(dx, dy));
        const wave = Math.exp(-dist * 1.45);
        const angle = Math.atan2(dy, dx) + (this.phases[i] - Math.PI) * 0.25;
        const radial = (0.14 + wave * 0.28) * (0.7 + (i % 5) * 0.14);
        const swirlX = -Math.sin(angle) * 0.08 * wave;
        const swirlY = Math.cos(angle) * 0.08 * wave;

        this.velPos[idx] += Math.cos(angle) * radial + swirlX;
        this.velPos[idx + 1] += Math.sin(angle) * radial + swirlY;
        this.velPos[idx + 2] += (0.18 + wave * 0.42) * (i % 2 === 0 ? 1 : -0.45);
      }
      this.tilt.targetY = -nx * 0.22;
      this.tilt.targetX = ny * 0.18;
      if (!this.rafId && this.isVisible) {
        this._startLoop();
      }
    }

    _buildRenderer(samples) {
      this.count = samples.length;
      if (this.badgeEl) {
        this.badgeEl.innerHTML = `<span class="pp-dot"></span>Anurag Tiwari · Click or hover to burst`;
      }

      this.basePos = new Float32Array(this.count * 3);
      this.currPos = new Float32Array(this.count * 3);
      this.velPos = new Float32Array(this.count * 3);
      this.colors = new Float32Array(this.count * 4);
      this.phases = new Float32Array(this.count);

      for (let i = 0; i < this.count; i++) {
        const p = samples[i];
        this.basePos[i * 3] = p.bx;
        this.basePos[i * 3 + 1] = p.by;
        this.basePos[i * 3 + 2] = p.bz;
        this.currPos[i * 3] = p.bx;
        this.currPos[i * 3 + 1] = p.by;
        this.currPos[i * 3 + 2] = p.bz;
        this.colors[i * 4] = p.r;
        this.colors[i * 4 + 1] = p.g;
        this.colors[i * 4 + 2] = p.b;
        this.colors[i * 4 + 3] = p.alpha;
        this.phases[i] = p.phase;
      }

      this._resizeCanvas();
      const gl = this.canvas.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'high-performance' });
      if (gl) {
        this.gl = gl;
        this._setupWebGL();
      } else {
        this.ctx2d = this.canvas.getContext('2d');
      }

      this._renderFrame(0);
      if (!this.reducedMotion && this.isVisible) {
        this._startLoop();
      }
    }

    _setupWebGL() {
      const gl = this.gl;
      const vsSource = `
        attribute vec3 aPosition;
        attribute vec4 aColor;
        uniform vec2 uTilt;
        uniform float uPointSize;
        varying vec4 vColor;
        void main() {
          float cx = cos(uTilt.x), sx = sin(uTilt.x);
          float cy = cos(uTilt.y), sy = sin(uTilt.y);
          vec3 p = aPosition;
          // Y rotation
          float px = p.x * cy - p.z * sy;
          float pz = p.x * sy + p.z * cy;
          // X rotation
          float py = p.y * cx - pz * sx;
          pz = p.y * sx + pz * cx;

          float perspective = 2.15 / (2.15 - pz);
          gl_Position = vec4(px * perspective, py * perspective, clamp(-pz * 0.4, -0.9, 0.9), 1.0);
          gl_PointSize = uPointSize * perspective * (0.85 + (pz + 0.4) * 0.45);
          vColor = aColor;
        }
      `;
      const fsSource = `
        precision mediump float;
        varying vec4 vColor;
        void main() {
          vec2 d = gl_PointCoord - vec2(0.5);
          float r = dot(d, d);
          if (r > 0.25) discard;
          float soft = smoothstep(0.25, 0.04, r);
          gl_FragColor = vec4(vColor.rgb, vColor.a * soft);
        }
      `;

      const compile = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        return sh;
      };

      this.vs = compile(gl.VERTEX_SHADER, vsSource);
      this.fs = compile(gl.FRAGMENT_SHADER, fsSource);
      this.program = gl.createProgram();
      gl.attachShader(this.program, this.vs);
      gl.attachShader(this.program, this.fs);
      gl.linkProgram(this.program);
      gl.useProgram(this.program);

      this.posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.currPos, gl.DYNAMIC_DRAW);
      const aPos = gl.getAttribLocation(this.program, 'aPosition');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

      this.colBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.colBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.colors, gl.STATIC_DRAW);
      const aCol = gl.getAttribLocation(this.program, 'aColor');
      gl.enableVertexAttribArray(aCol);
      gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, 0, 0);

      this.uTilt = gl.getUniformLocation(this.program, 'uTilt');
      this.uPointSize = gl.getUniformLocation(this.program, 'uPointSize');

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 0);
    }

    _stepPhysics(timeSec) {
      const n = this.count;
      const k = this.config.springStiffness;
      const damp = this.config.springDamping;
      const rMax = this.config.repelRadius;
      const rSq = rMax * rMax;
      const strength = this.config.repelStrength;
      const px = this.pointer.x;
      const py = this.pointer.y;
      const active = this.pointer.active;

      this.burstEnergy *= 0.94;
      this.tilt.x += (this.tilt.targetX - this.tilt.x) * 0.09;
      this.tilt.y += (this.tilt.targetY - this.tilt.y) * 0.09;

      for (let i = 0; i < n; i++) {
        const idx = i * 3;
        const ph = this.phases[i];
        // Gentle ambient breathing relief
        const tx = this.basePos[idx] + Math.sin(timeSec * 0.9 + ph) * 0.004;
        const ty = this.basePos[idx + 1] + Math.cos(timeSec * 0.8 + ph) * 0.004;
        const tz = this.basePos[idx + 2] + Math.sin(timeSec * 1.15 + ph) * 0.014;

        let fx = (tx - this.currPos[idx]) * k;
        let fy = (ty - this.currPos[idx + 1]) * k;
        let fz = (tz - this.currPos[idx + 2]) * k;

        if (active) {
          const dx = this.currPos[idx] - px;
          const dy = this.currPos[idx + 1] - py;
          const d2 = dx * dx + dy * dy;
          if (d2 < rSq && d2 > 1e-6) {
            const dist = Math.sqrt(d2);
            const falloff = 1 - dist / rMax;
            const push = falloff * falloff * strength;
            fx += (dx / dist) * push * 0.25;
            fy += (dy / dist) * push * 0.25;
            fz += push * 0.55;
          }
        }

        this.velPos[idx] = (this.velPos[idx] + fx) * damp;
        this.velPos[idx + 1] = (this.velPos[idx + 1] + fy) * damp;
        this.velPos[idx + 2] = (this.velPos[idx + 2] + fz) * damp;

        this.currPos[idx] += this.velPos[idx];
        this.currPos[idx + 1] += this.velPos[idx + 1];
        this.currPos[idx + 2] += this.velPos[idx + 2];
      }
    }

    _renderFrame(now) {
      const timeSec = now * 0.001;
      if (!this.reducedMotion) {
        this._stepPhysics(timeSec);
      }

      if (this.gl) {
        const gl = this.gl;
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.currPos);
        gl.uniform2f(this.uTilt, this.tilt.x, this.tilt.y);
        gl.uniform1f(
          this.uPointSize,
          this.config.pointSize * (1 + (this.burstEnergy || 0) * 0.48) * (this.dpr || 1) * (this.width / 420)
        );
        gl.drawArrays(gl.POINTS, 0, this.count);
      } else if (this.ctx2d) {
        const ctx = this.ctx2d;
        const cw = this.canvas.width;
        const ch = this.canvas.height;
        ctx.clearRect(0, 0, cw, ch);
        const dotR = (this.isMobile ? 1.5 : 1.75) * (this.dpr || 1);
        for (let i = 0; i < this.count; i++) {
          const x = (this.currPos[i * 3] * 0.5 + 0.5) * cw;
          const y = (-this.currPos[i * 3 + 1] * 0.5 + 0.5) * ch;
          const r = Math.round(this.colors[i * 4] * 255);
          const g = Math.round(this.colors[i * 4 + 1] * 255);
          const b = Math.round(this.colors[i * 4 + 2] * 255);
          const a = this.colors[i * 4 + 3].toFixed(2);
          ctx.fillStyle = `rgba(${r},${g},${b},${a})`;
          ctx.beginPath();
          ctx.arc(x, y, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    _startLoop() {
      const tick = now => {
        if (!this.isVisible || this.reducedMotion) {
          this.rafId = null;
          return;
        }
        this._renderFrame(now);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this.io) this.io.disconnect();
      this.canvas.removeEventListener('pointermove', this._onPointerMove);
      this.canvas.removeEventListener('pointerdown', this._onPointerDown);
      this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
      window.removeEventListener('resize', this._onResize);
      if (this.gl) {
        if (this.posBuf) this.gl.deleteBuffer(this.posBuf);
        if (this.colBuf) this.gl.deleteBuffer(this.colBuf);
        if (this.vs) this.gl.deleteShader(this.vs);
        if (this.fs) this.gl.deleteShader(this.fs);
        if (this.program) this.gl.deleteProgram(this.program);
      }
    }
  }

  global.PortfolioEffects = global.PortfolioEffects || {};
  global.PortfolioEffects.ParticlePortrait = ParticlePortrait;
})(window);
