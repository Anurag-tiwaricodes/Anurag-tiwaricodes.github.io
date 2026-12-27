/* ==========================================================================
   CinematicIntro — Initial-load WebGL opening sequence (4 Acts, ~7.6s)
   1. Sunlit Sky & Moving Volumetric Clouds -> "ANURAG"
   2. Smooth Twilight Dissolve -> "WHY ME?" milestone arc
      ("AI & ML", "Systems & Open Source", "3D & Full-Stack")
   3. High-Speed Aerial Night City Flythrough -> "BY NIGHT, I BUILD."
   4. Glowing Apartment Window Dive -> "COME IN."
   Strict isolation: plays ONLY once on initial site load, includes discreet
   "Skip Intro" (or Escape), disposes all WebGL resources cleanly on exit,
   and NEVER triggers when scrolling into or interacting with the 3D Studio.
   ========================================================================== */
(function (global) {
  'use strict';

  async function loadThreeCore() {
    try {
      return await import('three');
    } catch (e) {
      return await import('https://esm.sh/three@0.164.0');
    }
  }

  function makeCloudTexture(THREE) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const blobs = [
      [128, 128, 118, 0.42],
      [92, 134, 82, 0.34],
      [164, 132, 86, 0.34],
      [122, 98, 76, 0.30],
      [142, 152, 74, 0.25],
    ];
    blobs.forEach(([x, y, r, a]) => {
      const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.55, `rgba(255,248,236,${a * 0.48})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
    });
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeCityWindowTexture(THREE) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#090d19';
    ctx.fillRect(0, 0, 256, 512);

    const cols = 10;
    const rows = 26;
    const cw = 256 / cols;
    const rh = 512 / rows;
    const colors = ['#ffb84d', '#ffe08a', '#d6e8ff', '#ffb84d'];

    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        if (rand() < 0.46) continue;
        ctx.fillStyle = colors[(rand() * colors.length) | 0];
        ctx.globalAlpha = 0.52 + rand() * 0.48;
        ctx.fillRect(col * cw + 4, r * rh + 4, cw - 8, rh - 7);
      }
    }
    ctx.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  class CinematicIntro {
    constructor(mount, options = {}) {
      this.mount = mount;
      this.onComplete = typeof options.onComplete === 'function' ? options.onComplete : () => {};
      this.duration = 7.6;
      this.startTime = 0;
      this.finished = false;
      this.disposed = false;
      this.rafId = null;

      if (!mount) {
        this.onComplete();
        return;
      }

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        mount.innerHTML = '';
        this.onComplete();
        return;
      }

      this._buildDOM();
      this._init();
    }

    _buildDOM() {
      this.prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      this.mount.innerHTML = `
        <div class="cintro-root" role="dialog" aria-label="Portfolio opening sequence">
          <canvas class="cintro-canvas"></canvas>
          <div class="cintro-vignette" aria-hidden="true"></div>
          <div class="cintro-flash" aria-hidden="true"></div>

          <div class="cintro-stage">
            <div class="cintro-beat cintro-beat-1">
              <span class="cintro-kicker">BANGALORE · AI &amp; FRONTEND CRAFT</span>
              <h2 class="cintro-title-hero">ANURAG</h2>
            </div>

            <div class="cintro-beat cintro-beat-2">
              <span class="cintro-kicker">THE JOURNEY</span>
              <h2 class="cintro-title-mid">WHY ME?</h2>
              <svg class="cintro-arc-svg" viewBox="0 0 600 110" aria-hidden="true">
                <path d="M 40 92 Q 300 4 560 92" fill="none" stroke="url(#cintroArcGrad)" stroke-width="2" stroke-dasharray="6 6" />
                <defs>
                  <linearGradient id="cintroArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="#38bdf8" />
                    <stop offset="50%" stop-color="#a855f7" />
                    <stop offset="100%" stop-color="#ffb84d" />
                  </linearGradient>
                </defs>
              </svg>
              <div class="cintro-milestones">
                <div class="cintro-node"><em>01</em><strong>AI &amp; ML</strong><span>B.Tech CSE · Agents &amp; Vision</span></div>
                <div class="cintro-node"><em>02</em><strong>Systems &amp; Open Source</strong><span>15+ PRs · checkstyle &amp; mitmproxy</span></div>
                <div class="cintro-node"><em>03</em><strong>3D &amp; Full-Stack</strong><span>Blender · Three.js · Live Shipped</span></div>
              </div>
            </div>

            <div class="cintro-beat cintro-beat-3">
              <span class="cintro-kicker">ZERO TO PRODUCTION</span>
              <h2 class="cintro-title-city">BY NIGHT, I BUILD.</h2>
            </div>

            <div class="cintro-beat cintro-beat-4">
              <h2 class="cintro-title-enter">COME IN.</h2>
            </div>
          </div>

          <div class="cintro-hud">
            <div class="cintro-progress"><i class="cintro-progress-fill"></i></div>
            <button class="cintro-skip" type="button" data-intro-skip>Skip Intro →</button>
          </div>
        </div>
      `;

      this.rootEl = this.mount.querySelector('.cintro-root');
      this.canvas = this.mount.querySelector('.cintro-canvas');
      this.flashEl = this.mount.querySelector('.cintro-flash');
      this.progressFill = this.mount.querySelector('.cintro-progress-fill');
      this.beats = [
        this.mount.querySelector('.cintro-beat-1'),
        this.mount.querySelector('.cintro-beat-2'),
        this.mount.querySelector('.cintro-beat-3'),
        this.mount.querySelector('.cintro-beat-4'),
      ];
      this.skipBtn = this.mount.querySelector('[data-intro-skip]');
      this._onSkip = () => this.finish(true);
      this._onKeyDown = e => {
        if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
          if (e.key === 'Escape' || document.activeElement === this.skipBtn) {
            e.preventDefault();
            this.finish(true);
          }
        }
      };
      this.skipBtn.addEventListener('click', this._onSkip);
      window.addEventListener('keydown', this._onKeyDown);
    }

    async _init() {
      const THREE = await loadThreeCore();
      if (this.finished || this.disposed) return;
      this.THREE = THREE;

      const renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer = renderer;

      const scene = new THREE.Scene();
      this.scene = scene;

      const camera = new THREE.PerspectiveCamera(54, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 240);
      camera.position.set(0, 14, 46);
      this.camera = camera;

      // Sky gradient shader dome (Sunlit Clouds -> Twilight Violet -> Deep City Night)
      const skyGeo = new THREE.SphereGeometry(180, 24, 16);
      this.skyUniforms = {
        uTop: { value: new THREE.Color('#1d4ed8') },
        uMid: { value: new THREE.Color('#3b82f6') },
        uBot: { value: new THREE.Color('#93c5fd') },
      };
      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: this.skyUniforms,
        vertexShader: `
          varying vec3 vPos;
          void main() {
            vPos = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTop;
          uniform vec3 uMid;
          uniform vec3 uBot;
          varying vec3 vPos;
          void main() {
            float h = clamp(vPos.y * 0.5 + 0.5, 0.0, 1.0);
            vec3 col = mix(uBot, uMid, smoothstep(0.32, 0.58, h));
            col = mix(col, uTop, smoothstep(0.55, 0.92, h));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      scene.add(new THREE.Mesh(skyGeo, skyMat));

      scene.fog = new THREE.FogExp2('#8ebce8', 0.006);

      // Act 1 volumetric sunlit clouds (drifting sprite quads)
      this.cloudTex = makeCloudTexture(THREE);
      this.cloudMat = new THREE.SpriteMaterial({
        map: this.cloudTex,
        color: '#fffbf2',
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      this.cloudGroup = new THREE.Group();
      for (let i = 0; i < 64; i++) {
        const sp = new THREE.Sprite(this.cloudMat);
        const lane = (i % 2 === 0 ? -1 : 1) * (5 + ((i * 19) % 28));
        sp.position.set(lane + Math.sin(i * 1.7) * 8, 9 + ((i * 13) % 14), 40 - i * 1.6);
        const sc = 9 + (i % 5) * 3.8;
        sp.scale.set(sc * 1.7, sc * 0.95, 1);
        this.cloudGroup.add(sp);
      }
      scene.add(this.cloudGroup);

      // Act 2 Starfield particles
      const starCount = 420;
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        starPos[i * 3] = (Math.random() - 0.5) * 180;
        starPos[i * 3 + 1] = 6 + Math.random() * 82;
        starPos[i * 3 + 2] = -140 + Math.random() * 190;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      this.starMat = new THREE.PointsMaterial({ color: '#e2ecff', size: 0.38, transparent: true, opacity: 0.0 });
      scene.add(new THREE.Points(starGeo, this.starMat));

      // Act 3 Night Metropolis (220 Instanced Skyscrapers flanking central aerial boulevard)
      this.winTex = makeCityWindowTexture(THREE);
      this.cityMat = new THREE.MeshBasicMaterial({
        map: this.winTex,
        color: '#ffffff',
        transparent: true,
        opacity: 0.0,
      });
      const bGeo = new THREE.BoxGeometry(1, 1, 1);
      const count = 220;
      this.cityInst = new THREE.InstancedMesh(bGeo, this.cityMat, count);
      const dummy = new THREE.Object3D();
      let seed = 9182;
      const rnd = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const lane = 6.5 + Math.floor(rnd() * 4) * 5.2 + rnd() * 2.4;
        const z = 24 - (i / count) * 145;
        const h = 10 + rnd() * 28;
        const w = 3.2 + rnd() * 3.8;
        const d = 3.2 + rnd() * 4.2;
        dummy.position.set(side * lane, -8 + h * 0.5, z);
        dummy.scale.set(w, h, d);
        dummy.updateMatrix();
        this.cityInst.setMatrixAt(i, dummy.matrix);
      }
      this.cityInst.instanceMatrix.needsUpdate = true;
      scene.add(this.cityInst);

      // Street neon arteries
      const roadMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.0 });
      this.roadMat = roadMat;
      [-3.8, 3.8].forEach(rx => {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 150), roadMat);
        line.position.set(rx, -7.8, -48);
        scene.add(line);
      });

      // Act 4 Hero Target Building & Glowing Golden Apartment Window (straight ahead at z = -88!)
      this.heroGroup = new THREE.Group();
      this.heroGroup.position.set(0, -8, -88);
      const heroTower = new THREE.Mesh(
        new THREE.BoxGeometry(10, 28, 8),
        new THREE.MeshBasicMaterial({ map: this.winTex, color: '#94a3b8', transparent: true, opacity: 0 })
      );
      this.heroTowerMat = heroTower.material;
      heroTower.position.y = 14;
      this.heroGroup.add(heroTower);

      // Wide glowing panoramic studio window at center-upper face of the hero tower (z_local = +4.04)
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 2.75, 0.16),
        new THREE.MeshBasicMaterial({ color: '#111827', transparent: true, opacity: 0 })
      );
      this.heroFrameMat = frame.material;
      frame.position.set(0, 14.4, 4.02);
      this.heroGroup.add(frame);

      this.winGlowMat = new THREE.MeshBasicMaterial({ color: '#ffcc70', transparent: true, opacity: 0 });
      const winPane = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 2.45), this.winGlowMat);
      winPane.position.set(0, 14.4, 4.11);
      this.heroGroup.add(winPane);

      // Mullion silhouette bars across golden window
      const mullionMat = new THREE.MeshBasicMaterial({ color: '#0b0f19', transparent: true, opacity: 0 });
      this.heroMullionMat = mullionMat;
      [-1.35, 0, 1.35].forEach(mx => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.06), mullionMat);
        bar.position.set(mx, 14.4, 4.12);
        this.heroGroup.add(bar);
      });
      scene.add(this.heroGroup);

      this._onResize = () => {
        if (!this.renderer || !this.camera) return;
        this.renderer.setSize(window.innerWidth, window.innerHeight, false);
        this.camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
        this.camera.updateProjectionMatrix();
      };
      window.addEventListener('resize', this._onResize);

      this.startTime = performance.now();
      this._tick(this.startTime);
    }

    _tick(now) {
      if (this.finished || this.disposed) return;
      const elapsed = (now - this.startTime) / 1000;
      const p = Math.min(1, elapsed / this.duration);

      if (this.progressFill) this.progressFill.style.transform = `scaleX(${p})`;

      // Smooth Sky + Fog Color Choreography across the 4 Acts
      const tTwilight = smoothstep(1.8, 3.6, elapsed);
      const tNight = smoothstep(3.6, 5.2, elapsed);

      const cTopDay = new this.THREE.Color('#1e40af');
      const cTopDusk = new this.THREE.Color('#191742');
      const cTopNight = new this.THREE.Color('#040712');
      this.skyUniforms.uTop.value.copy(cTopDay).lerp(cTopDusk, tTwilight).lerp(cTopNight, tNight);

      const cMidDay = new this.THREE.Color('#3b82f6');
      const cMidDusk = new this.THREE.Color('#442f78');
      const cMidNight = new this.THREE.Color('#0b1328');
      this.skyUniforms.uMid.value.copy(cMidDay).lerp(cMidDusk, tTwilight).lerp(cMidNight, tNight);

      const cBotDay = new this.THREE.Color('#93c5fd');
      const cBotDusk = new this.THREE.Color('#704488');
      const cBotNight = new this.THREE.Color('#14203b');
      this.skyUniforms.uBot.value.copy(cBotDay).lerp(cBotDusk, tTwilight).lerp(cBotNight, tNight);

      this.scene.fog.color.copy(this.skyUniforms.uMid.value);

      // Cloud fade + forward drift in Acts 1-2
      this.cloudMat.opacity = (1 - smoothstep(2.4, 4.2, elapsed)) * 0.72;
      this.cloudGroup.visible = this.cloudMat.opacity > 0.01;
      this.cloudGroup.position.z = elapsed * 6.5;

      // Stars fade in Acts 2-3
      this.starMat.opacity = smoothstep(2.0, 3.5, elapsed) * 0.85;

      // City buildings & glowing apartment window ONLY visible in Acts 3-4 (zero faint ghostly silhouettes in Act 1-2 sky!)
      const cityAlpha = smoothstep(3.45, 4.55, elapsed);
      const showCity = cityAlpha > 0.01;
      this.cityInst.visible = showCity;
      this.heroGroup.visible = showCity;
      this.cityMat.opacity = cityAlpha;
      this.roadMat.opacity = cityAlpha * 0.65;
      this.heroTowerMat.opacity = cityAlpha;
      this.heroFrameMat.opacity = cityAlpha;
      this.winGlowMat.opacity = smoothstep(4.2, 5.4, elapsed);
      this.heroMullionMat.opacity = smoothstep(4.2, 5.4, elapsed);

      // Smooth Camera Flight Path
      if (elapsed < 2.2) {
        // Act 1: gliding through sunlit sky & clouds
        const k = elapsed / 2.2;
        this.camera.position.set(Math.sin(k * 1.4) * 1.8, lerp(14.5, 13.8, k), lerp(44, 24, k));
        this.camera.lookAt(0, 12.8, -40);
      } else if (elapsed < 4.1) {
        // Act 2: twilight arc overlook
        const k = smoothstep(2.2, 4.1, elapsed);
        this.camera.position.set(lerp(1.4, 0, k), lerp(13.8, 11.5, k), lerp(24, 6, k));
        this.camera.lookAt(0, lerp(12.8, 8.2, k), -75);
      } else if (elapsed < 6.0) {
        // Act 3: high-speed aerial dive over lit city avenue
        const k = smoothstep(4.1, 6.0, elapsed);
        this.camera.position.set(Math.sin(k * Math.PI) * 1.5, lerp(11.5, 6.8, k), lerp(6, -56, k));
        this.camera.lookAt(0, lerp(8.2, 6.4, k), -88);
      } else {
        // Act 4: accelerating straight into the golden lit studio window (0, 6.4, -83.9)!
        const k = smoothstep(6.0, 7.6, elapsed);
        const easeIn = k * k * (2.2 - 1.2 * k);
        this.camera.position.set(0, lerp(6.8, 6.4, easeIn), lerp(-56, -83.2, easeIn));
        this.camera.lookAt(0, 6.4, -92);
        this.camera.fov = lerp(54, 72, easeIn);
        this.camera.updateProjectionMatrix();
        if (this.flashEl) {
          const flashA = smoothstep(0.68, 0.98, k);
          this.flashEl.style.opacity = String(flashA);
        }
      }

      // Beat Typography Choreography (CSS active class triggers smooth crisp transitions)
      const beatIdx = elapsed < 2.0 ? 0 : elapsed < 4.05 ? 1 : elapsed < 5.95 ? 2 : 3;
      this.beats.forEach((b, idx) => {
        if (b) b.classList.toggle('is-active', idx === beatIdx);
      });

      this.renderer.render(this.scene, this.camera);

      if (elapsed >= this.duration) {
        this.finish(false);
        return;
      }
      this.rafId = requestAnimationFrame(t => this._tick(t));
    }

    finish(skipped) {
      if (this.finished) return;
      this.finished = true;
      if (this.rafId) cancelAnimationFrame(this.rafId);

      if (this.rootEl) {
        this.rootEl.classList.add(skipped ? 'is-exiting-fast' : 'is-exiting');
      }

      const fadeMs = skipped ? 280 : 520;
      setTimeout(() => this.destroy(), fadeMs);
    }

    destroy() {
      if (this.disposed) return;
      this.disposed = true;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this._onResize) window.removeEventListener('resize', this._onResize);
      if (this._onKeyDown) window.removeEventListener('keydown', this._onKeyDown);
      if (this.skipBtn && this._onSkip) this.skipBtn.removeEventListener('click', this._onSkip);

      document.body.style.overflow = this.prevOverflow || '';

      if (this.cloudTex) this.cloudTex.dispose();
      if (this.winTex) this.winTex.dispose();
      if (this.scene) {
        this.scene.traverse(obj => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach(m => m && m.dispose && m.dispose());
          }
        });
      }
      if (this.renderer) {
        this.renderer.dispose();
        const gl = this.renderer.getContext && this.renderer.getContext();
        const ext = gl && gl.getExtension('WEBGL_lose_context');
        if (ext) ext.loseContext();
      }
      if (this.mount) this.mount.innerHTML = '';
      this.onComplete();
    }
  }

  global.PortfolioEffects = global.PortfolioEffects || {};
  global.PortfolioEffects.CinematicIntro = CinematicIntro;
})(window);
