/**
 * LiquidDistortion — Scroll-Triggered WebGL GLSL Melt Transition
 * Ripples the featured portrait/visual like liquid mercury using Simplex noise + UV waves
 * driven by scroll progress and velocity, melting seamlessly into the next section.
 */
(function (global) {
  'use strict';

  /* ================= CONFIG (Swap featured transition image here) ================= */
  const DEFAULT_CONFIG = {
    imageSrc: 'profile.jpg',
    noiseScale: 3.4,
    baseAmplitude: 0.018,
    velocityScale: 0.055,
  };

  class LiquidDistortion {
    constructor(container, userConfig = {}) {
      this.container = typeof container === 'string' ? document.querySelector(container) : container;
      if (!this.container) return;

      this.config = { ...DEFAULT_CONFIG, ...userConfig };
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.isVisible = true;
      this.rafId = null;

      this.scrollProgress = 0;
      this.targetProgress = 0;
      this.velocity = 0;
      this.lastScrollY = window.scrollY;
      this.textureReady = false;

      this._initDOM();
      this._initObserver();
      this._bindEvents();
      this._initWebGL();
    }

    _initDOM() {
      this.container.classList.add('ld-section');
      this.container.innerHTML = `
        <div class="ld-canvas-wrap">
          <canvas class="ld-canvas" aria-hidden="true"></canvas>
          <div class="ld-fade-top" aria-hidden="true"></div>
          <div class="ld-fade-bottom" aria-hidden="true"></div>
          <div class="container ld-caption">
            <span class="ld-pill">Scroll Melt · WebGL GLSL Displacement</span>
            <p class="ld-sub">Frontend architecture, open-source engineering, and AI-assisted web craft — flowing from identity into proof of work.</p>
          </div>
        </div>
      `;
      this.canvas = this.container.querySelector('.ld-canvas');
      this._resize();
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
        { threshold: 0.01 }
      );
      this.io.observe(this.container);
    }

    _bindEvents() {
      this._onScroll = () => {
        const y = window.scrollY;
        const delta = y - this.lastScrollY;
        this.lastScrollY = y;
        this.velocity = Math.max(-1.6, Math.min(1.6, this.velocity + delta * 0.015));

        const rect = this.container.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        const p = 1 - (rect.bottom / (vh + rect.height));
        this.targetProgress = Math.max(0, Math.min(1, p));
      };

      this._onResize = () => this._resize();
      window.addEventListener('scroll', this._onScroll, { passive: true });
      window.addEventListener('resize', this._onResize, { passive: true });
    }

    _resize() {
      const rect = this.container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(300, Math.floor(rect.width || window.innerWidth));
      const h = Math.max(180, Math.floor(rect.height || 260));
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      if (this.gl) {
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      }
      if (this.reducedMotion && this.textureReady) {
        this._draw(0);
      }
    }

    _initWebGL() {
      const gl = this.canvas.getContext('webgl', { alpha: true, antialias: true });
      if (!gl) {
        this._draw2DFallback();
        return;
      }
      this.gl = gl;

      const vs = `
        attribute vec2 aPos;
        varying vec2 vUv;
        void main() {
          vUv = aPos * 0.5 + 0.5;
          vUv.y = 1.0 - vUv.y;
          gl_Position = vec4(aPos, 0.0, 1.0);
        }
      `;

      // Simplex-inspired 2D noise + organic liquid mercury distortion fragment shader
      const fs = `
        precision mediump float;
        varying vec2 vUv;
        uniform sampler2D uTex;
        uniform float uTime;
        uniform float uProgress;
        uniform float uVelocity;
        uniform float uHasTex;
        uniform float uDark;

        vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
        vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
        vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

        float snoise(vec2 v) {
          const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
          vec2 i = floor(v + dot(v, C.yy));
          vec2 x0 = v - i + dot(i, C.xx);
          vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
          vec4 x12 = x0.xyxy + C.xxzz;
          x12.xy -= i1;
          i = mod289(i);
          vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
          vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
          m = m * m;
          m = m * m;
          vec3 x = 2.0 * fract(p * C.www) - 1.0;
          vec3 h = abs(x) - 0.5;
          vec3 ox = floor(x + 0.5);
          vec3 a0 = x - ox;
          m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
          vec3 g;
          g.x = a0.x * x0.x + h.x * x0.y;
          g.yz = a0.yz * x12.xz + h.yz * x12.yw;
          return 130.0 * dot(m, g);
        }

        void main() {
          vec2 uv = vUv;
          float energy = 0.018 + abs(uVelocity) * 0.045 + sin(uProgress * 3.14159) * 0.032;

          float n1 = snoise(vec2(uv.x * 3.5 + uTime * 0.25, uv.y * 2.8 - uProgress * 2.2));
          float n2 = snoise(vec2(uv.x * 6.0 - uTime * 0.18, uv.y * 5.2 + uProgress * 1.8));
          vec2 wave = vec2(n1 * 0.8 + n2 * 0.35, n2 * 0.9 + sin(uv.x * 9.0 + uTime) * 0.15) * energy;

          // Subtle downward melt stretch synced to scroll progress
          vec2 distUv = uv + wave;
          distUv.y = clamp(mix(distUv.y, distUv.y * 0.65 + 0.25, uProgress * 0.45), 0.02, 0.98);
          distUv.x = clamp(distUv.x, 0.02, 0.98);

          vec3 col;
          if (uHasTex > 0.5) {
            // Subtle chromatic mercury split along ripple peaks
            float split = abs(uVelocity) * 0.008 + 0.002;
            float r = texture2D(uTex, clamp(distUv + vec2(split, 0.0), 0.0, 1.0)).r;
            float g = texture2D(uTex, distUv).g;
            float b = texture2D(uTex, clamp(distUv - vec2(split, 0.0), 0.0, 1.0)).b;
            col = vec3(r, g, b);
          } else {
            vec3 cA = vec3(0.39, 0.40, 0.95);
            vec3 cB = vec3(0.22, 0.74, 0.97);
            col = mix(cA, cB, smoothstep(-0.6, 0.8, n1 + distUv.x * 0.6));
          }

          // Blend into portfolio accent & liquid mercury specular sheen
          float spec = smoothstep(0.35, 0.9, n1 + n2 * 0.5) * (0.22 + abs(uVelocity) * 0.25);
          vec3 tint = mix(vec3(0.39, 0.40, 0.95), vec3(0.55, 0.36, 0.96), uv.x);
          col = mix(col, tint, 0.38) + vec3(0.75, 0.82, 1.0) * spec * 0.45;

          vec3 bgCol = uDark > 0.5 ? vec3(0.03, 0.04, 0.065) : vec3(0.97, 0.98, 0.99);
          float verticalFade = smoothstep(0.0, 0.34, uv.y) * smoothstep(1.0, 0.66, uv.y);
          float meltAlpha = verticalFade * (0.55 - uProgress * 0.28);
          col = mix(bgCol, col, clamp(meltAlpha, 0.08, 0.68));

          gl_FragColor = vec4(col, 1.0);
        }
      `;

      const compile = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        return sh;
      };

      this.vs = compile(gl.VERTEX_SHADER, vs);
      this.fs = compile(gl.FRAGMENT_SHADER, fs);
      this.program = gl.createProgram();
      gl.attachShader(this.program, this.vs);
      gl.attachShader(this.program, this.fs);
      gl.linkProgram(this.program);
      gl.useProgram(this.program);

      this.vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(this.program, 'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      this.uTime = gl.getUniformLocation(this.program, 'uTime');
      this.uProgress = gl.getUniformLocation(this.program, 'uProgress');
      this.uVelocity = gl.getUniformLocation(this.program, 'uVelocity');
      this.uHasTex = gl.getUniformLocation(this.program, 'uHasTex');
      this.uDark = gl.getUniformLocation(this.program, 'uDark');

      this._loadTexture();
      if (!this.reducedMotion && this.isVisible) {
        this._startLoop();
      } else {
        this._draw(0);
      }
    }

    _loadTexture() {
      const gl = this.gl;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          // Test pixel access via offscreen canvas to avoid file:// SecurityError
          const test = document.createElement('canvas');
          test.width = 4;
          test.height = 4;
          const tctx = test.getContext('2d');
          tctx.drawImage(img, 0, 0, 4, 4);
          tctx.getImageData(0, 0, 1, 1);

          this.tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, this.tex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          this.textureReady = true;
        } catch (err) {
          this.textureReady = false;
        }
        this._draw(performance.now());
      };
      img.onerror = () => {
        this.textureReady = false;
        this._draw(performance.now());
      };
      img.src = this.config.imageSrc;
    }

    _draw2DFallback() {
      const ctx = this.canvas.getContext('2d');
      if (!ctx) return;
      const g = ctx.createLinearGradient(0, 0, this.canvas.width, this.canvas.height);
      g.addColorStop(0, 'rgba(99,102,241,0.18)');
      g.addColorStop(0.5, 'rgba(139,92,246,0.18)');
      g.addColorStop(1, 'rgba(56,189,248,0.16)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    _draw(now) {
      if (!this.gl) return;
      const gl = this.gl;
      this.scrollProgress += (this.targetProgress - this.scrollProgress) * 0.08;
      this.velocity *= 0.9;
      const isDark = document.documentElement.dataset.theme === 'dark' ? 1.0 : 0.0;

      gl.uniform1f(this.uTime, now * 0.001);
      gl.uniform1f(this.uProgress, this.scrollProgress);
      gl.uniform1f(this.uVelocity, this.velocity);
      gl.uniform1f(this.uHasTex, this.textureReady ? 1.0 : 0.0);
      gl.uniform1f(this.uDark, isDark);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    _startLoop() {
      const tick = now => {
        if (!this.isVisible || this.reducedMotion) {
          this.rafId = null;
          return;
        }
        this._draw(now);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this.io) this.io.disconnect();
      window.removeEventListener('scroll', this._onScroll);
      window.removeEventListener('resize', this._onResize);
      if (this.gl) {
        if (this.tex) this.gl.deleteTexture(this.tex);
        if (this.vbo) this.gl.deleteBuffer(this.vbo);
        if (this.vs) this.gl.deleteShader(this.vs);
        if (this.fs) this.gl.deleteShader(this.fs);
        if (this.program) this.gl.deleteProgram(this.program);
      }
    }
  }

  global.PortfolioEffects = global.PortfolioEffects || {};
  global.PortfolioEffects.LiquidDistortion = LiquidDistortion;
})(window);
