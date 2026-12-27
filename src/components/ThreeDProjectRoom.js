/**
 * ThreeDProjectRoom — Realistic Blender-Crafted 3D Developer Studio Room
 * Features:
 * - Loads real Blender `.glb` exports (`studio_room.glb` + rigged/animated `character.glb`)
 * - ACESFilmicToneMapping + PMREM RoomEnvironment reflections + soft PCF shadows
 * - Full 6-State Cinematic Entry Choreography (Door -> Walk -> LookAround -> Remote/TV -> CD 01 -> 360° Free)
 * - Skip Intro / Replay Intro + Minimal Camera Presets (Free 360°, Desk Close-Up, TV Focus)
 * - Unrestricted 360° OrbitControls + unlimited close/wide zoom with dynamic outer-wall cutaway
 * - Physical clickable Lamp_Switch, TV_Power_Btn, TV_Remote, Door, and 5 Removable CDs + CD_Tray
 * - Real VideoTexture playback from `/videos/*.mp4` + custom GLSL NO SIGNAL / static shader fallback
 * - Full hybrid Foley audio (`SoundManager`) for every mechanical & electronic interaction
 */
(function (global) {
  'use strict';

  const DEFAULT_CONFIG = {
    projects: [],
    onInspect: null,
  };

  async function loadThreeStack() {
    try {
      const [THREE, orbitMod, gltfMod, dracoMod, envMod] = await Promise.all([
        import('three'),
        import('three/addons/controls/OrbitControls.js'),
        import('three/addons/loaders/GLTFLoader.js'),
        import('three/addons/loaders/DRACOLoader.js'),
        import('three/addons/environments/RoomEnvironment.js'),
      ]);
      return {
        THREE,
        OrbitControls: orbitMod.OrbitControls,
        GLTFLoader: gltfMod.GLTFLoader,
        DRACOLoader: dracoMod.DRACOLoader,
        RoomEnvironment: envMod.RoomEnvironment,
      };
    } catch (err) {
      // Fallback without importmap via esm.sh if needed
      try {
        const [THREE, orbitMod, gltfMod, dracoMod, envMod] = await Promise.all([
          import('https://esm.sh/three@0.164.0'),
          import('https://esm.sh/three@0.164.0/examples/jsm/controls/OrbitControls.js'),
          import('https://esm.sh/three@0.164.0/examples/jsm/loaders/GLTFLoader.js'),
          import('https://esm.sh/three@0.164.0/examples/jsm/loaders/DRACOLoader.js'),
          import('https://esm.sh/three@0.164.0/examples/jsm/environments/RoomEnvironment.js'),
        ]);
        return {
          THREE,
          OrbitControls: orbitMod.OrbitControls,
          GLTFLoader: gltfMod.GLTFLoader,
          DRACOLoader: dracoMod.DRACOLoader,
          RoomEnvironment: envMod.RoomEnvironment,
        };
      } catch (e2) {
        return null;
      }
    }
  }

  function createNoSignalLabelTexture(THREE, project) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 576;
    const ctx = c.getContext('2d');
    const accent = (project && project.color) || '#38bdf8';
    const num = (project && project.num) || '01';
    const title = (project && project.title) || 'NO SIGNAL';
    const fileHint = (project && project.fallbackFilename) || `${num}-project.mp4`;

    ctx.clearRect(0, 0, c.width, c.height);

    // Subtle crisp frame outline & channel corner badge
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, c.width - 72, c.height - 72);

    ctx.fillStyle = 'rgba(6, 10, 18, 0.72)';
    ctx.fillRect(62, 58, 360, 44);
    ctx.fillStyle = accent;
    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`CH ${num}  //  ${title.toUpperCase()}`, 78, 80);

    // Centered NO SIGNAL OSD box
    ctx.fillStyle = 'rgba(5, 8, 15, 0.84)';
    ctx.fillRect(212, 204, 600, 168);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(212, 204, 600, 168);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 42px "JetBrains Mono", monospace';
    ctx.fillText('NO SIGNAL', c.width / 2, 256);

    ctx.fillStyle = accent;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(`Drop /videos/${fileHint}`, c.width / 2, 316);

    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  function createStaticShaderMaterial(THREE, accentHex, labelTex) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPower: { value: 0 },
        uGlitch: { value: 0 },
        uColor: { value: new THREE.Color(accentHex || '#38bdf8') },
        uLabelTex: { value: labelTex },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uPower;
        uniform float uGlitch;
        uniform vec3 uColor;
        uniform sampler2D uLabelTex;
        varying vec2 vUv;

        float hash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        void main() {
          if (uPower <= 0.01) {
            gl_FragColor = vec4(0.012, 0.016, 0.028, 1.0);
            return;
          }

          // Vertical CRT power collapse/expand envelope
          float yDist = abs(vUv.y - 0.5) * 2.0;
          float beamMask = smoothstep(uPower, max(0.0, uPower - 0.08), yDist);
          float lineFlash = smoothstep(0.06, 0.0, abs(vUv.y - 0.5)) * (1.0 - smoothstep(0.2, 0.9, uPower));

          // Analog jitter + horizontal sync wave
          vec2 uv = vUv;
          float syncBar = exp(-pow((uv.y - fract(uTime * 0.19)) * 11.0, 2.0));
          uv.x += (syncBar * 0.015 + uGlitch * 0.04) * sin(uv.y * 55.0 + uTime * 22.0);

          // High-frequency monochrome static snow + scanlines
          float snow = hash(floor(uv * vec2(320.0, 180.0)) + fract(uTime * 17.3));
          float scan = 0.86 + 0.14 * sin(uv.y * 520.0 + uTime * 6.0);
          float vig = 1.0 - dot((vUv - 0.5) * vec2(1.1, 1.25), (vUv - 0.5) * vec2(1.1, 1.25));

          vec3 baseNoise = mix(vec3(0.04, 0.05, 0.09), uColor * 0.42 + vec3(0.28), snow * 0.72);
          baseNoise += uColor * syncBar * 0.18;
          baseNoise *= scan * clamp(vig, 0.25, 1.0);

          // Overlay crisp NO SIGNAL OSD texture
          vec4 osd = texture2D(uLabelTex, clamp(uv, 0.0, 1.0));
          vec3 col = mix(baseNoise, osd.rgb, osd.a * 0.95);
          col = mix(vec3(0.015, 0.02, 0.03), col, beamMask) + uColor * lineFlash * 1.4;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }

  class ThreeDProjectRoom {
    constructor(container, userConfig = {}) {
      this.container = typeof container === 'string' ? document.querySelector(container) : container;
      if (!this.container) return;

      this.config = { ...DEFAULT_CONFIG, ...userConfig };
      const globalStudio = Array.isArray(global.STUDIO_PROJECTS) ? global.STUDIO_PROJECTS : [];
      this.projects = this._mergeProjects(this.config.projects, globalStudio);

      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.isVisible = true;
      this.rafId = null;
      this.mode = null;

      this.sound = global.PortfolioEffects && global.PortfolioEffects.SoundManager
        ? new global.PortfolioEffects.SoundManager()
        : null;

      this.activeIdx = 0;
      this.state = 'loading'; // loading | door_closed | intro_running | interactive_360
      this.introAbort = false;
      this.cdBusy = false;

      // Device states
      this.doorOpenProgress = 0;
      this.doorTargetOpen = 0;
      this.lampOn = true;
      this.lampSwitchProgress = 1;
      this.tvOn = false;
      this.tvPowerAnim = 0;
      this.tvGlitch = 0;
      this.trayOpen = false;
      this.trayProgress = 0;
      this.loadedDiscIdx = -1;
      this.discSpinVel = 0;

      // Media state
      this.availableVideos = new Set();
      this.videoMuted = true;
      this.videoPaused = false;
      this.activeVideoEl = null;
      this.activeVideoTex = null;
      this.videoPool = new Map();

      // Hover & Raycast state
      this.hoveredTarget = null;
      this.interactives = [];
      this.discData = [];

      // Camera transition helper
      this.camLerp = null;

      this._initDOM();
      this._initObserver();
      this._bindUIEvents();
      this._bootEngine();
    }

    _mergeProjects(mainProjects, studioProjects) {
      if (studioProjects.length) {
        return studioProjects.map((sp, i) => {
          const mp = (mainProjects && mainProjects[i]) || {};
          return { ...mp, ...sp };
        });
      }
      return (mainProjects || []).map((mp, i) => ({
        ...mp,
        num: mp.num || String(i + 1).padStart(2, '0'),
        videoSrc: `/videos/0${i + 1}-${mp.id || 'project'}.mp4`,
        fallbackFilename: `0${i + 1}-${mp.id || 'project'}.mp4`,
      }));
    }

    _initDOM() {
      this.container.classList.add('room-shell');
      const pills = this.projects
        .map(
          (p, i) => `
          <button class="room-die-btn ${i === 0 ? 'is-active' : ''}" type="button" data-die-idx="${i}">
            <span class="room-die-dot" style="background:${p.color || '#38bdf8'}"></span>
            <span>CD ${p.num} · ${p.title}</span>
          </button>`
        )
        .join('');

      this.container.innerHTML = `
        <div class="room-viewport" id="roomViewport">
          <canvas class="room-canvas" aria-label="Interactive 3D developer studio modeled in Blender"></canvas>

          <div class="room-hud-top">
            <div class="room-status" id="roomStatusPill">
              <span class="room-live-dot" id="roomStatusDot"></span>
              <span id="roomChannelText">Loading 3D Studio (.glb)...</span>
            </div>
            <div class="room-cam-actions">
              <button class="room-cam-btn" data-cam-preset="free" id="camFreeBtn" type="button" hidden>Free 360°</button>
              <button class="room-cam-btn" data-cam-preset="desk" id="camDeskBtn" type="button" hidden>Desk Close-Up</button>
              <button class="room-cam-btn" data-cam-preset="tv" id="camTvBtn" type="button" hidden>TV Focus</button>
              <button class="room-cam-btn is-accent" id="roomIntroBtn" type="button">Skip Intro ⏭</button>
            </div>
          </div>

          <div class="room-tooltip" id="roomTooltip" hidden></div>

          <div class="room-entry-prompt" id="roomEntryPrompt">
            <button type="button" class="room-entry-cta" id="roomDoorCtaBtn">
              🚪 Click door to enter Anurag's Studio
            </button>
          </div>
        </div>

        <div class="room-console-bar">
          <div class="room-dice-tray" role="group" aria-label="Select a project CD to load into the deck">
            ${pills}
          </div>

          <div class="room-reel-actions">
            <button class="btn ghost small" id="roomAudioToggleBtn" type="button" aria-label="Toggle studio sound effects">🔊 Sound: On</button>
            <button class="btn ghost small" id="tvPlayPauseBtn" type="button" title="Play or Pause TV playback">⏯ Play/Pause</button>
            <button class="btn ghost small" id="tvMuteBtn" type="button" title="Mute or Unmute TV video">🔇 TV Muted</button>
            <button class="btn ghost small" id="tvExpandBtn" type="button" title="Expand TV view">⛶ Expand TV</button>
            <button class="btn primary small" id="roomInspectBtn" type="button">Case Study</button>
            <a class="btn ghost small" id="roomLiveLink" href="#" target="_blank" rel="noopener">Live ↗</a>
          </div>
        </div>

        <dialog id="studioTheaterDialog" class="memory-dialog" aria-labelledby="studioTheaterTitle">
          <div class="dialog-head">
            <h2 id="studioTheaterTitle">LED TV Monitor</h2>
            <button class="icon-btn" id="closeStudioTheater" type="button" aria-label="Close TV monitor modal">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>
          <div class="dialog-body">
            <div class="studio-theater-stage" id="studioTheaterStage"></div>
            <div class="memory-meta-row">
              <div>
                <span class="eyebrow" id="studioTheaterBadge">CH 01</span>
                <p id="studioTheaterSub" class="memory-caption-text"></p>
              </div>
              <div class="memory-nav-btns">
                <a class="btn ghost small" id="studioTheaterLive" href="#" target="_blank" rel="noopener">Live Demo ↗</a>
                <a class="btn ghost small" id="studioTheaterGit" href="#" target="_blank" rel="noopener">GitHub ↗</a>
              </div>
            </div>
          </div>
        </dialog>
      `;

      this.viewport = this.container.querySelector('#roomViewport');
      this.canvas = this.container.querySelector('.room-canvas');
      this.statusDot = this.container.querySelector('#roomStatusDot');
      this.channelText = this.container.querySelector('#roomChannelText');
      this.tooltip = this.container.querySelector('#roomTooltip');
      this.entryPrompt = this.container.querySelector('#roomEntryPrompt');
      this.doorCtaBtn = this.container.querySelector('#roomDoorCtaBtn');
      this.introBtn = this.container.querySelector('#roomIntroBtn');
      this.camBtns = Array.from(this.container.querySelectorAll('[data-cam-preset]'));
      this.dieBtns = Array.from(this.container.querySelectorAll('.room-die-btn'));
      this.audioToggleBtn = this.container.querySelector('#roomAudioToggleBtn');
      this.tvPlayPauseBtn = this.container.querySelector('#tvPlayPauseBtn');
      this.tvMuteBtn = this.container.querySelector('#tvMuteBtn');
      this.tvExpandBtn = this.container.querySelector('#tvExpandBtn');
      this.inspectBtn = this.container.querySelector('#roomInspectBtn');
      this.liveLink = this.container.querySelector('#roomLiveLink');
      this.theaterDialog = this.container.querySelector('#studioTheaterDialog');
      this.theaterTitle = this.container.querySelector('#studioTheaterTitle');
      this.theaterStage = this.container.querySelector('#studioTheaterStage');
      this.theaterBadge = this.container.querySelector('#studioTheaterBadge');
      this.theaterSub = this.container.querySelector('#studioTheaterSub');
      this.theaterLive = this.container.querySelector('#studioTheaterLive');
      this.theaterGit = this.container.querySelector('#studioTheaterGit');
      this.closeTheaterBtn = this.container.querySelector('#closeStudioTheater');

      this._syncMetaBar(0);
    }

    _syncMetaBar(idx) {
      const p = this.projects[idx];
      if (!p) return;
      this.activeIdx = idx;
      this.dieBtns.forEach((btn, i) => btn.classList.toggle('is-active', i === idx));
      if (this.liveLink) {
        if (p.live) {
          this.liveLink.href = p.live;
          this.liveLink.style.display = 'inline-flex';
        } else {
          this.liveLink.style.display = 'none';
        }
      }
      if (this.channelText && this.state === 'interactive_360') {
        const tvState = this.tvOn ? `TV CH ${p.num} · ${p.title}` : 'TV Standby · Click Power/Remote';
        this.channelText.textContent = tvState;
      }
      if (this.statusDot) {
        this.statusDot.style.background = this.tvOn ? '#22c55e' : '#f59e0b';
        this.statusDot.style.boxShadow = this.tvOn
          ? '0 0 10px rgba(34, 197, 94, 0.85)'
          : '0 0 8px rgba(245, 158, 11, 0.75)';
      }
    }

    _initObserver() {
      if (!('IntersectionObserver' in window)) return;
      this.io = new IntersectionObserver(
        entries => {
          this.isVisible = entries[0].isIntersecting;
          if (this.isVisible && !this.rafId && this.mode === 'webgl') {
            this._lastTime = performance.now();
            this._startLoop();
          } else if (!this.isVisible && this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
          }
        },
        { threshold: 0.04 }
      );
      this.io.observe(this.container);
    }

    _bindUIEvents() {
      if (this.doorCtaBtn) {
        this.doorCtaBtn.addEventListener('click', e => {
          e.stopPropagation();
          if (this.sound) this.sound.unlock();
          if (this.state === 'door_closed') {
            this.runCinematicIntro();
          }
        });
      }

      if (this.introBtn) {
        this.introBtn.addEventListener('click', e => {
          e.stopPropagation();
          if (this.sound) this.sound.unlock();
          if (this.state === 'interactive_360') {
            this.replayIntro();
          } else {
            this.skipIntro();
          }
        });
      }

      this.camBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          this.setCameraPreset(btn.dataset.camPreset);
        });
      });

      this.dieBtns.forEach((btn, i) => {
        btn.addEventListener('click', () => {
          if (this.sound) this.sound.unlock();
          if (this.state === 'door_closed' || this.state === 'intro_running') {
            this.skipIntro(i);
            return;
          }
          this.swapToCD(i);
        });
      });

      if (this.audioToggleBtn) {
        this.audioToggleBtn.addEventListener('click', () => {
          if (!this.sound) return;
          const m = this.sound.setMuted(!this.sound.muted);
          this.audioToggleBtn.textContent = m ? '🔇 Sound: Off' : '🔊 Sound: On';
        });
      }

      if (this.tvPlayPauseBtn) {
        this.tvPlayPauseBtn.addEventListener('click', () => {
          if (!this.tvOn) {
            this.toggleTVPower(true);
            return;
          }
          this.videoPaused = !this.videoPaused;
          if (this.activeVideoEl) {
            if (this.videoPaused) this.activeVideoEl.pause();
            else this.activeVideoEl.play().catch(() => {});
          }
          this.tvPlayPauseBtn.textContent = this.videoPaused ? '▶ Resume' : '⏯ Play/Pause';
        });
      }

      if (this.tvMuteBtn) {
        this.tvMuteBtn.addEventListener('click', () => {
          this.videoMuted = !this.videoMuted;
          if (this.activeVideoEl) this.activeVideoEl.muted = this.videoMuted;
          this.tvMuteBtn.textContent = this.videoMuted ? '🔇 TV Muted' : '🔊 TV Unmuted';
        });
      }

      if (this.tvExpandBtn) {
        this.tvExpandBtn.addEventListener('click', () => this._openTheaterModal());
      }

      if (this.closeTheaterBtn && this.theaterDialog) {
        this.closeTheaterBtn.addEventListener('click', () => this._closeTheaterModal());
        this.theaterDialog.addEventListener('click', e => {
          if (e.target === this.theaterDialog) this._closeTheaterModal();
        });
        this.theaterDialog.addEventListener('close', () => {
          const vid = this.theaterStage && this.theaterStage.querySelector('video');
          if (vid) vid.pause();
        });
      }

      if (this.inspectBtn) {
        this.inspectBtn.addEventListener('click', () => {
          const p = this.projects[this.activeIdx];
          if (p && typeof this.config.onInspect === 'function') {
            this.config.onInspect(p);
          }
        });
      }
    }

    async _fetchAvailableVideos() {
      const candidates = ['public/videos/manifest.json', 'videos/manifest.json'];
      for (const url of candidates) {
        try {
          const res = await fetch(url, { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.files)) {
              data.files.forEach(f => this.availableVideos.add(f));
              this._videoBasePrefix = url.replace('manifest.json', '');
              return;
            }
          }
        } catch (e) {}
      }
    }

    async _resolveAssetUrl(candidates) {
      for (const url of candidates) {
        try {
          const res = await fetch(url, { method: 'HEAD' });
          if (res.ok) return url;
        } catch (e) {}
      }
      return candidates[0];
    }

    async _bootEngine() {
      const stack = await loadThreeStack();
      if (!stack) {
        if (this.channelText) this.channelText.textContent = 'WebGL / Three.js unavailable';
        return;
      }
      Object.assign(this, stack);
      const THREE = this.THREE;

      const renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer = renderer;

      const isDark = document.documentElement.dataset.theme === 'dark';
      this.themeTarget = isDark ? 1 : 0;
      this.themeBlend = this.themeTarget;
      this.cityWindowMats = [];
      this.beaconMats = [];
      this.windowGlassMats = [];

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(isDark ? '#070c1a' : '#8ec1ef');
      scene.fog = new THREE.Fog(isDark ? '#0a1226' : '#a7d0f4', 16, 72);
      this.scene = scene;

      // Subtle PBR reflection environment via PMREM RoomEnvironment (zero external .hdr needed)
      const pmrem = new THREE.PMREMGenerator(renderer);
      this.pmrem = pmrem;
      this.envRT = pmrem.fromScene(new this.RoomEnvironment(), 0.04);
      scene.environment = this.envRT.texture;
      if ('environmentIntensity' in scene) scene.environmentIntensity = isDark ? 0.42 : 0.72;

      const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.03, 120);
      camera.position.set(0.45, 1.48, 3.95);
      this.camera = camera;

      const controls = new this.OrbitControls(camera, this.canvas);
      controls.target.set(0.0, 1.24, 2.26);
      controls.enableDamping = true;
      controls.dampingFactor = 0.065;
      // Room-bounded 360° horizontal orbit + full downward & upward pitch (no zooming past walls)
      controls.enablePan = true;
      controls.zoomSpeed = 1.15;
      controls.minAzimuthAngle = -Infinity;
      controls.maxAzimuthAngle = Infinity;
      controls.minPolarAngle = 0.14;
      controls.maxPolarAngle = Math.PI * 0.78;
      controls.minDistance = 0.24;
      controls.maxDistance = 3.25;
      controls.enabled = false;
      controls.update();
      this.controls = controls;

      this._setupLights();
      this._setupSkyDomeAndStars();
      this._setupThemeObserver();

      const gltfLoader = new this.GLTFLoader();
      const dracoLoader = new this.DRACOLoader();
      dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.164.0/examples/jsm/libs/draco/gltf/');
      gltfLoader.setDRACOLoader(dracoLoader);
      this.dracoLoader = dracoLoader;

      try {
        await this._fetchAvailableVideos();
        const loadModelWithFallback = async candidates => {
          for (let i = 0; i < candidates.length; i++) {
            try {
              return await gltfLoader.loadAsync(candidates[i]);
            } catch (e) {
              if (i === candidates.length - 1) throw e;
            }
          }
          return null;
        };
        const [roomGltf, charGltf] = await Promise.all([
          loadModelWithFallback(['public/models/studio_room.glb', '/models/studio_room.glb']),
          loadModelWithFallback(['public/models/character.glb', '/models/character.glb']),
        ]);

        this._mountStudioRoom(roomGltf);
        this._mountCharacter(charGltf);
        this._bindPointerEvents();

        this.mode = 'webgl';
        this._resizeThree();
        this._enterClosedDoorState();

        if (this.reducedMotion) {
          this.skipIntro(0);
        }

        this._lastTime = performance.now();
        if (this.isVisible) this._startLoop();
      } catch (err) {
        if (this.channelText) this.channelText.textContent = 'Failed loading studio GLB models';
        console.error('ThreeDProjectRoom GLB boot error:', err);
      }
    }

    _setupLights() {
      const THREE = this.THREE;
      const hemi = new THREE.HemisphereLight('#cbd5e1', '#182032', 0.45);
      this.scene.add(hemi);
      this.hemiLight = hemi;

      // Sun / Moon DirectionalLight outside left panoramic window casting mullion shadows on desk & floor
      const sunLight = new THREE.DirectionalLight('#fff0d4', 2.8);
      sunLight.position.set(-10.5, 6.2, 2.6);
      sunLight.target.position.set(0.25, 0.45, -0.55);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.left = -3.8;
      sunLight.shadow.camera.right = 3.8;
      sunLight.shadow.camera.top = 3.6;
      sunLight.shadow.camera.bottom = -3.6;
      sunLight.shadow.camera.near = 2.5;
      sunLight.shadow.camera.far = 24.0;
      sunLight.shadow.bias = -0.0008;
      this.scene.add(sunLight);
      this.scene.add(sunLight.target);
      this.sunLight = sunLight;

      // Subtle warm city window bounce fill along interior left sill at night
      const cityBounce = new THREE.PointLight('#ffbe6b', 0.0, 5.5, 1.4);
      cityBounce.position.set(-2.9, 1.45, -0.32);
      this.scene.add(cityBounce);
      this.cityBounce = cityBounce;

      // Exterior hallway fill light (outside door in State 0)
      const hallLight = new THREE.PointLight('#93c5fd', 3.4, 5.2, 1.4);
      hallLight.position.set(0.32, 2.08, 3.35);
      this.scene.add(hallLight);

      // Warm interior doorway spill light (visible through frosted door window when closed)
      const doorwayWarm = new THREE.PointLight('#ffcf96', 2.2, 4.2, 1.4);
      doorwayWarm.position.set(0.0, 1.65, 1.75);
      this.scene.add(doorwayWarm);

      // Architectural ceiling linear fixture inside studio
      const ceilingLight = new THREE.PointLight('#fff1e0', 5.0, 9.5, 1.3);
      ceilingLight.position.set(0.0, 2.52, -0.35);
      ceilingLight.castShadow = true;
      ceilingLight.shadow.mapSize.set(1024, 1024);
      ceilingLight.shadow.bias = -0.0015;
      this.scene.add(ceilingLight);
      this.ceilingLight = ceilingLight;

      // Desk Study Lamp SpotLight (toggled ON/OFF by Lamp_Switch!)
      const lampSpot = new THREE.SpotLight('#ffd699', 8.5, 4.5, Math.PI * 0.36, 0.58, 1.35);
      lampSpot.position.set(-0.50, 1.18, -1.50);
      lampSpot.target.position.set(-0.02, 0.75, -1.30);
      lampSpot.castShadow = true;
      lampSpot.shadow.mapSize.set(1024, 1024);
      lampSpot.shadow.bias = -0.001;
      this.scene.add(lampSpot);
      this.scene.add(lampSpot.target);
      this.lampSpot = lampSpot;

      // Ambient TV screen bounce light
      const tvBounce = new THREE.PointLight('#38bdf8', 0.0, 3.2, 1.5);
      tvBounce.position.set(-0.10, 1.24, -1.30);
      this.scene.add(tvBounce);
      this.tvBounce = tvBounce;
    }

    _setupSkyDomeAndStars() {
      const THREE = this.THREE;
      // Exterior vertical sky dome surrounding city skyline
      const skyGeo = new THREE.SphereGeometry(78, 24, 16);
      this.skyUniforms = {
        uTop: { value: new THREE.Color('#3e84d8') },
        uHoriz: { value: new THREE.Color('#b9daf8') },
        uLow: { value: new THREE.Color('#f7dfbf') },
      };
      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.skyUniforms,
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vWorldPos = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTop;
          uniform vec3 uHoriz;
          uniform vec3 uLow;
          varying vec3 vWorldPos;
          void main() {
            float y = vWorldPos.y;
            vec3 col = mix(uLow, uHoriz, smoothstep(-0.15, 0.12, y));
            col = mix(col, uTop, smoothstep(0.08, 0.65, y));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      this.skyDome = new THREE.Mesh(skyGeo, skyMat);
      this.scene.add(this.skyDome);

      // Subtle night starfield over upper-left horizon outside window
      const sCount = 340;
      const sPos = new Float32Array(sCount * 3);
      for (let i = 0; i < sCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = 0.12 + Math.random() * 1.15;
        const r = 68;
        sPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
        sPos[i * 3 + 1] = Math.sin(phi) * r;
        sPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
      }
      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
      this.starMat = new THREE.PointsMaterial({
        color: '#e2ecff',
        size: 0.24,
        transparent: true,
        opacity: this.themeBlend * 0.85,
        fog: false,
      });
      this.starField = new THREE.Points(sGeo, this.starMat);
      this.scene.add(this.starField);
    }

    _setupThemeObserver() {
      const syncFromDom = () => {
        this.themeTarget = document.documentElement.dataset.theme === 'dark' ? 1 : 0;
      };
      syncFromDom();
      this._applyThemeAtmosphere(this.themeBlend, 0);
      this.themeObserver = new MutationObserver(syncFromDom);
      this.themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme', 'class'],
      });
    }

    _applyThemeAtmosphere(b, timeSec) {
      const THREE = this.THREE;
      if (!THREE || !this.scene) return;

      // Sky & Fog colors smoothly interpolated (0 = Sunlit Day <-> 1 = Living Night City)
      const dayTop = new THREE.Color('#3b82d6');
      const dayHoriz = new THREE.Color('#b6daf9');
      const dayLow = new THREE.Color('#fbe6c9');
      const nightTop = new THREE.Color('#050816');
      const nightHoriz = new THREE.Color('#0e162b');
      const nightLow = new THREE.Color('#131b32');

      if (this.skyUniforms) {
        this.skyUniforms.uTop.value.copy(dayTop).lerp(nightTop, b);
        this.skyUniforms.uHoriz.value.copy(dayHoriz).lerp(nightHoriz, b);
        this.skyUniforms.uLow.value.copy(dayLow).lerp(nightLow, b);
      }
      const dayBg = new THREE.Color('#95c6f2');
      const nightBg = new THREE.Color('#070c1a');
      if (this.scene.background && this.scene.background.isColor) {
        this.scene.background.copy(dayBg).lerp(nightBg, b);
      }
      if (this.scene.fog) {
        const dayFog = new THREE.Color('#b2d6f5');
        const nightFog = new THREE.Color('#0b1326');
        this.scene.fog.color.copy(dayFog).lerp(nightFog, b);
      }

      if ('environmentIntensity' in this.scene) {
        this.scene.environmentIntensity = 0.72 - b * 0.34;
      }

      if (this.starMat) {
        this.starMat.opacity = Math.max(0, (b - 0.35) / 0.65) * 0.85;
      }

      // Daylight sunlight -> Soft night moonlight through side window
      if (this.sunLight) {
        const daySunCol = new THREE.Color('#fff1d4');
        const nightMoonCol = new THREE.Color('#7393df');
        this.sunLight.color.copy(daySunCol).lerp(nightMoonCol, b);
        this.sunLight.intensity = 3.05 - b * 2.62; // 3.05 daylight -> 0.43 moonlight
      }

      if (this.hemiLight) {
        const daySky = new THREE.Color('#dcebff');
        const nightSky = new THREE.Color('#5a72a8');
        const dayGnd = new THREE.Color('#7c6d5c');
        const nightGnd = new THREE.Color('#0c1222');
        this.hemiLight.color.copy(daySky).lerp(nightSky, b);
        this.hemiLight.groundColor.copy(dayGnd).lerp(nightGnd, b);
        this.hemiLight.intensity = 1.25 - b * 0.88; // 1.25 day fill -> 0.37 night
      }

      if (this.ceilingLight) {
        this.ceilingLight.intensity = 2.6 - b * 1.15; // airier natural day, cozy moody night
      }

      if (this.cityBounce) {
        this.cityBounce.intensity = b * 0.95;
      }

      // City skyscraper windows: dark reflective glass in daylight -> illuminated warm/cool lights at night
      const nightGlowOn = Math.max(0, (b - 0.15) / 0.85);
      this.cityWindowMats.forEach((mat, i) => {
        if (nightGlowOn > 0.01) {
          // Subtle living city shimmer + occasional room light variance per batch
          const pulse = Math.sin(timeSec * (0.38 + i * 0.17) + i * 2.1) * 0.16;
          const stepToggle = Math.sin(timeSec * 0.55 + i * 3.7) > 0.72 ? 0.14 : 0.0;
          mat.emissiveIntensity = nightGlowOn * (2.05 + i * 0.22 + pulse + stepToggle);
          mat.envMapIntensity = 0.25 + (1 - nightGlowOn) * 1.0;
        } else {
          mat.emissiveIntensity = 0.02;
          mat.envMapIntensity = 1.25;
        }
      });

      this.beaconMats.forEach((mat, i) => {
        const blink = 0.45 + 0.55 * Math.sin(timeSec * 2.4 + i * 1.2);
        mat.emissiveIntensity = nightGlowOn * (1.2 + 2.8 * blink);
      });
    }

    _mountStudioRoom(roomGltf) {
      const THREE = this.THREE;
      const root = roomGltf.scene;
      this.roomRoot = root;
      this.scene.add(root);

      const seenCityMats = new Set();
      const seenBeaconMats = new Set();
      const seenGlassMats = new Set();

      root.traverse(obj => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (
            obj.name.startsWith('City_Tower') ||
            obj.name.startsWith('City_Ground') ||
            obj.name.includes('Glass') ||
            obj.name.includes('TV_Screen')
          ) {
            obj.castShadow = false;
          }

          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach(m => {
            if (!m) return;
            if (m.name && m.name.startsWith('City_Building_Windows') && !seenCityMats.has(m)) {
              seenCityMats.add(m);
              if (m.emissive) m.emissive.set('#ffffff');
              m.emissiveIntensity = this.themeBlend > 0.5 ? 2.15 : 0.02;
              this.cityWindowMats.push(m);
            } else if (m.name === 'Mat_City_Aviation_Beacon' && !seenBeaconMats.has(m)) {
              seenBeaconMats.add(m);
              this.beaconMats.push(m);
            } else if ((m.name === 'Mat_Window_Glass' || obj.name === 'Studio_Window_Glass') && !seenGlassMats.has(m)) {
              seenGlassMats.add(m);
              m.transparent = true;
              m.opacity = 0.16;
              m.roughness = 0.05;
              m.metalness = 0.18;
              m.depthWrite = false;
              m.needsUpdate = true;
              this.windowGlassMats.push(m);
            }
          });
        }
      });

      this.doorPivot = root.getObjectByName('Door_Pivot');
      this.studioDoor = root.getObjectByName('Studio_Door');
      this.doorHandle = root.getObjectByName('Door_Handle');
      this.lampBase = root.getObjectByName('Desk_Lamp_Base');
      this.lampSwitch = root.getObjectByName('Lamp_Switch');
      this.lampBulb = root.getObjectByName('Lamp_Bulb');
      this.tvScreen = root.getObjectByName('TV_Screen');
      this.tvPowerBtn = root.getObjectByName('TV_Power_Btn');
      this.tvStatusLed = root.getObjectByName('TV_Status_LED');
      this.tvRemote = root.getObjectByName('TV_Remote');
      this.cdDeck = root.getObjectByName('CD_Player_Deck');
      this.cdTray = root.getObjectByName('CD_Tray');

      if (this.lampBulb && this.lampBulb.material) {
        this.lampBulb.material = this.lampBulb.material.clone();
        this.lampBulbOnIntensity = this.lampBulb.material.emissiveIntensity || 4.5;
      }

      if (this.tvStatusLed && this.tvStatusLed.material) {
        this.tvStatusLed.material = this.tvStatusLed.material.clone();
      }

      if (this.tvRemote) {
        this.remoteHomePos = this.tvRemote.position.clone();
        this.remoteHomeQuat = this.tvRemote.quaternion.clone();
      }

      if (this.cdTray) {
        this.trayClosedPos = this.cdTray.position.clone();
        // Local +Z slides the tray forward cleanly out of CD_Player_Deck
        this.trayOpenPos = this.trayClosedPos.clone().add(new THREE.Vector3(0, 0, 0.155));
      }

      // Create GLSL Shader fallback & Standby Material for TV_Screen
      this.tvOffMat = new THREE.MeshStandardMaterial({
        color: '#060910',
        roughness: 0.16,
        metalness: 0.18,
      });
      this.noSignalLabelTex = createNoSignalLabelTexture(THREE, this.projects[0]);
      this.tvStaticMat = createStaticShaderMaterial(THREE, this.projects[0] && this.projects[0].color, this.noSignalLabelTex);
      if (this.tvScreen) {
        this.tvScreen.material = this.tvOffMat;
      }

      // Register Interactive Hit Targets & CD Disc/Case Data
      const registerTarget = (node, kind, label, extra = {}) => {
        if (!node) return;
        node.traverse(child => {
          if (child.isMesh) {
            child.userData.interact = { kind, label, root: node, ...extra };
            this.interactives.push(child);
          }
        });
      };

      registerTarget(this.doorPivot, 'door', 'Click door to toggle / enter studio');
      registerTarget(this.lampSwitch, 'lamp', 'Toggle Desk Lamp Switch');
      registerTarget(this.lampBase, 'lamp', 'Toggle Desk Lamp');
      registerTarget(this.lampBulb, 'lamp', 'Toggle Desk Lamp');
      root.traverse(obj => {
        if (obj.isMesh && (obj.name.startsWith('Desk_Lamp') || obj.name.startsWith('Lamp_')) && !obj.userData.interact) {
          registerTarget(obj, 'lamp', 'Toggle Desk Lamp Switch');
        }
      });
      registerTarget(this.tvPowerBtn, 'tv_power', 'TV Power Button');
      registerTarget(this.tvRemote, 'tv_power', 'Aim TV Remote (Power)');
      registerTarget(this.cdDeck, 'cd_eject', 'Eject / Close CD Tray');

      this.discData = this.projects.map((p, idx) => {
        const nStr = String(idx + 1).padStart(2, '0');
        const caseObj = root.getObjectByName(p.caseNode || `CD_Case_${nStr}`);
        const discObj = root.getObjectByName(p.discNode || `CD_Disc_${nStr}`);
        const entry = {
          idx,
          project: p,
          caseObj,
          discObj,
          homePos: discObj ? discObj.position.clone() : new THREE.Vector3(),
          homeQuat: discObj ? discObj.quaternion.clone() : new THREE.Quaternion(),
          hoverAmt: 0,
        };
        registerTarget(caseObj, 'cd', `Play CD ${p.num}: ${p.title}`, { idx });
        registerTarget(discObj, 'cd', `Play CD ${p.num}: ${p.title}`, { idx });
        return entry;
      });

      this._applyLampState(true);
      this._applyTVLed(false);
      this._applyThemeAtmosphere(this.themeBlend, 0);
    }

    _mountCharacter(charGltf) {
      const THREE = this.THREE;
      const charRoot = charGltf.scene;
      this.charRoot = charRoot;
      this.scene.add(charRoot);

      charRoot.traverse(obj => {
        if (obj.isMesh || obj.isSkinnedMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
        }
      });

      this.mixer = new THREE.AnimationMixer(charRoot);
      this.clips = {};
      this.actions = {};
      (charGltf.animations || []).forEach(clip => {
        const act = this.mixer.clipAction(clip);
        this.clips[clip.name] = clip;
        this.actions[clip.name] = act;
        if (clip.name === 'LookAround' || clip.name === 'PickUp') {
          act.setLoop(THREE.LoopOnce);
          act.clampWhenFinished = true;
        } else {
          act.setLoop(THREE.LoopRepeat);
        }
      });
      this.activeAction = null;
      this._playCharAction('Idle', 0.01);
    }

    _playCharAction(name, fadeSec = 0.35, timeScale = 1.0) {
      if (!this.actions) return;
      const next = this.actions[name];
      if (!next) return;
      next.enabled = true;
      next.setEffectiveTimeScale(timeScale);
      next.setEffectiveWeight(1.0);
      next.reset();
      next.play();
      if (this.activeAction && this.activeAction !== next) {
        this.activeAction.crossFadeTo(next, fadeSec, true);
      }
      this.activeAction = next;
    }

    _enterClosedDoorState() {
      this.state = 'door_closed';
      this.introAbort = true;
      this.doorTargetOpen = 0;
      this.doorOpenProgress = 0;
      if (this.doorPivot) this.doorPivot.rotation.y = 0;

      // Reset TV, remote, and all CDs cleanly back to home cases
      this._forceStopVideo();
      this.tvOn = false;
      this.tvPowerAnim = 0;
      if (this.tvScreen) this.tvScreen.material = this.tvOffMat;
      if (this.tvBounce) this.tvBounce.intensity = 0;
      this._applyTVLed(false);

      this.trayOpen = false;
      this.trayProgress = 0;
      if (this.cdTray && this.trayClosedPos) this.cdTray.position.copy(this.trayClosedPos);

      this.loadedDiscIdx = -1;
      this.discData.forEach(d => {
        if (d.discObj) {
          d.discObj.position.copy(d.homePos);
          d.discObj.quaternion.copy(d.homeQuat);
        }
      });
      if (this.tvRemote && this.remoteHomePos) {
        this.tvRemote.position.copy(this.remoteHomePos);
        this.tvRemote.quaternion.copy(this.remoteHomeQuat);
      }

      // Position character just outside closed doorway facing studio interior
      if (this.charRoot) {
        this.charRoot.position.set(-0.36, 0.0, 2.86);
        this.charRoot.rotation.y = Math.PI - 0.18;
        this._playCharAction('Idle', 0.1);
      }

      if (this.controls) this.controls.enabled = false;
      this.camera.position.set(0.42, 1.46, 4.02);
      if (this.controls) this.controls.target.set(0.0, 1.24, 2.26);
      this.camera.lookAt(0.0, 1.24, 2.26);
      this.camLerp = null;
      this._clampCameraInsideStudio();

      if (this.entryPrompt) this.entryPrompt.classList.remove('is-hidden');
      if (this.introBtn) {
        this.introBtn.textContent = 'Skip Intro ⏭';
        this.introBtn.hidden = false;
      }
      this.camBtns.forEach(b => (b.hidden = true));
      if (this.channelText) this.channelText.textContent = 'Door Closed · Click to Enter Studio';
    }

    _tweenValue(durationMs, onUpdate, checkAbort = true) {
      return new Promise(resolve => {
        const start = performance.now();
        const step = now => {
          if (checkAbort && this.introAbort) {
            resolve(false);
            return;
          }
          const t = Math.min(1, (now - start) / durationMs);
          onUpdate(t);
          if (t < 1) {
            requestAnimationFrame(step);
          } else {
            resolve(true);
          }
        };
        requestAnimationFrame(step);
      });
    }

    _sleep(ms, checkAbort = true) {
      return new Promise(resolve => {
        const start = performance.now();
        const wait = now => {
          if (checkAbort && this.introAbort) {
            resolve(false);
            return;
          }
          if (now - start >= ms) resolve(true);
          else requestAnimationFrame(wait);
        };
        requestAnimationFrame(wait);
      });
    }

    async runCinematicIntro() {
      if (this.state === 'intro_running') return;
      this.state = 'intro_running';
      this.introAbort = false;

      if (this.entryPrompt) this.entryPrompt.classList.add('is-hidden');
      if (this.channelText) this.channelText.textContent = 'Entering Studio...';

      // --- STATE 1: Door opens + Character Walks inside ---
      if (this.sound) this.sound.play('doorOpen');
      this.doorTargetOpen = 1;
      this._playCharAction('Walk', 0.25, 1.08);

      const startCharPos = new this.THREE.Vector3(-0.36, 0.0, 2.86);
      const midCharPos = new this.THREE.Vector3(0.0, 0.0, 1.55);
      const deskStandPos = new this.THREE.Vector3(-0.22, 0.0, -0.45);
      const camStart = this.camera.position.clone();
      const camDoorFollow = new this.THREE.Vector3(0.62, 1.58, 1.72);
      const tgtStart = this.controls.target.clone();
      const tgtRoom = new this.THREE.Vector3(-0.08, 1.15, -1.15);

      const ok1 = await this._tweenValue(2600, t => {
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        if (this.charRoot) {
          if (t < 0.42) {
            const lt = t / 0.42;
            this.charRoot.position.lerpVectors(startCharPos, midCharPos, lt);
            this.charRoot.rotation.y = Math.PI - 0.18 * (1 - lt);
          } else {
            const lt = (t - 0.42) / 0.58;
            this.charRoot.position.lerpVectors(midCharPos, deskStandPos, lt);
            this.charRoot.rotation.y = Math.PI + 0.12 * lt;
          }
        }
        this.camera.position.lerpVectors(camStart, camDoorFollow, e);
        this.controls.target.lerpVectors(tgtStart, tgtRoom, e);
        this.camera.lookAt(this.controls.target);
      });
      if (!ok1) return;

      // --- STATE 2: LookAround ---
      if (this.channelText) this.channelText.textContent = 'Checking studio setup...';
      this._playCharAction('LookAround', 0.35);
      const camInspect = new this.THREE.Vector3(0.75, 1.48, 0.25);
      const camFrom2 = this.camera.position.clone();
      const ok2 = await this._tweenValue(1900, t => {
        const e = 1 - Math.pow(1 - t, 3);
        this.camera.position.lerpVectors(camFrom2, camInspect, e);
        this.camera.lookAt(this.controls.target);
      });
      if (!ok2) return;

      // --- STATE 3: Picks up Remote & Powers ON TV ---
      if (this.channelText) this.channelText.textContent = 'Powering on LED TV...';
      this._playCharAction('PickUp', 0.3);

      const camRemotePos = new this.THREE.Vector3(0.68, 1.42, 0.12);
      const camFrom3 = this.camera.position.clone();
      const ok3 = await this._tweenValue(650, t => {
        const e = 1 - Math.pow(1 - t, 3);
        this.camera.position.lerpVectors(camFrom3, camRemotePos, e);
        this.camera.lookAt(this.controls.target);
      });
      if (!ok3) return;

      // Lift remote gently toward aiming hand
      if (this.tvRemote && this.remoteHomePos) {
        const aimPos = new this.THREE.Vector3(-0.08, 1.12, -0.78);
        const aimQuat = new this.THREE.Quaternion().setFromEuler(new this.THREE.Euler(-0.35, -0.35, 0.1));
        await this._tweenValue(460, t => {
          const e = 1 - Math.pow(1 - t, 3);
          this.tvRemote.position.lerpVectors(this.remoteHomePos, aimPos, e);
          this.tvRemote.position.y += Math.sin(t * Math.PI) * 0.08;
          this.tvRemote.quaternion.slerpQuaternions(this.remoteHomeQuat, aimQuat, e);
        });
        if (this.introAbort) return;

        if (this.sound) this.sound.play('remoteClick');
        await this._sleep(140);
        if (this.introAbort) return;
        this.toggleTVPower(true);

        // Set remote back down cleanly
        await this._tweenValue(420, t => {
          const e = 1 - Math.pow(1 - t, 2);
          this.tvRemote.position.lerpVectors(aimPos, this.remoteHomePos, e);
          this.tvRemote.quaternion.slerpQuaternions(aimQuat, this.remoteHomeQuat, e);
        });
        if (this.introAbort) return;
      }

      // --- STATE 4: Insert CD_Disc_01 into CD_Tray ---
      if (this.channelText) this.channelText.textContent = 'Inserting CD 01 · LogLens...';
      // Move character subtly off to the left so desk & TV are unobstructed
      const settlePos = new this.THREE.Vector3(-0.88, 0.0, -0.52);
      const startSettle = this.charRoot ? this.charRoot.position.clone() : settlePos.clone();
      this._playCharAction('Walk', 0.25, 0.95);
      await this._tweenValue(850, t => {
        const e = 1 - Math.pow(1 - t, 2);
        if (this.charRoot) {
          this.charRoot.position.lerpVectors(startSettle, settlePos, e);
          this.charRoot.rotation.y = (Math.PI + 0.12) * (1 - e) + 1.55 * e;
        }
      });
      if (this.introAbort) return;
      this._playCharAction('Idle', 0.35);

      await this.swapToCD(0, true);
      if (this.introAbort) return;

      // --- STATE 5: Unlock Free 360° Interactive Mode ---
      this._unlockInteractive360();
    }

    skipIntro(initialDiscIdx = 0) {
      this.introAbort = true;
      this.doorTargetOpen = 1;
      this.doorOpenProgress = 1;
      if (this.doorPivot) this.doorPivot.rotation.y = 1.42;

      if (this.charRoot) {
        this.charRoot.position.set(-0.88, 0.0, -0.52);
        this.charRoot.rotation.y = 1.55;
        this._playCharAction('Idle', 0.15);
      }

      if (this.tvRemote && this.remoteHomePos) {
        this.tvRemote.position.copy(this.remoteHomePos);
        this.tvRemote.quaternion.copy(this.remoteHomeQuat);
      }

      this.toggleTVPower(true, true);
      this._instantLoadCD(initialDiscIdx);
      this._unlockInteractive360();
    }

    replayIntro() {
      this.cdBusy = false;
      this._enterClosedDoorState();
      setTimeout(() => this.runCinematicIntro(), 180);
    }

    _unlockInteractive360() {
      this.state = 'interactive_360';
      if (this.entryPrompt) this.entryPrompt.classList.add('is-hidden');
      if (this.introBtn) {
        this.introBtn.textContent = 'Replay Intro ↺';
        this.introBtn.hidden = false;
      }
      this.camBtns.forEach(b => (b.hidden = false));
      this._syncMetaBar(this.activeIdx);
      this.setCameraPreset('desk');
      if (this.controls) this.controls.enabled = true;
    }

    setCameraPreset(preset) {
      if (!this.controls || !this.camera) return;
      const THREE = this.THREE;
      this.camBtns.forEach(b => b.classList.toggle('is-active', b.dataset.camPreset === preset));

      let pos;
      let tgt;
      if (preset === 'free') {
        pos = new THREE.Vector3(1.36, 1.56, 1.15);
        tgt = new THREE.Vector3(-0.22, 1.02, -1.12);
      } else if (preset === 'tv') {
        pos = new THREE.Vector3(-0.08, 1.24, -0.45);
        tgt = new THREE.Vector3(-0.10, 1.22, -1.71);
      } else {
        // desk close-up
        pos = new THREE.Vector3(0.32, 1.38, -0.18);
        tgt = new THREE.Vector3(0.06, 1.02, -1.48);
      }

      this.camLerp = {
        fromPos: this.camera.position.clone(),
        toPos: pos,
        fromTgt: this.controls.target.clone(),
        toTgt: tgt,
        t: 0,
      };
    }

    _applyLampState(on) {
      this.lampOn = on;
      if (this.lampSpot) this.lampSpot.intensity = on ? 8.5 : 0.0;
      if (this.lampBulb && this.lampBulb.material) {
        this.lampBulb.material.emissiveIntensity = on ? this.lampBulbOnIntensity : 0.05;
      }
    }

    toggleLamp() {
      if (this.sound) this.sound.play('lampSwitch');
      this._applyLampState(!this.lampOn);
    }

    _applyTVLed(on) {
      if (!this.tvStatusLed || !this.tvStatusLed.material) return;
      const col = on ? '#22c55e' : '#ef4444';
      this.tvStatusLed.material.color.set(col);
      this.tvStatusLed.material.emissive.set(col);
      this.tvStatusLed.material.emissiveIntensity = on ? 3.2 : 1.8;
    }

    toggleTVPower(forceOn = null, silent = false) {
      const next = forceOn === null ? !this.tvOn : Boolean(forceOn);
      if (next === this.tvOn && !silent) return;
      this.tvOn = next;
      this._applyTVLed(next);

      if (!silent && this.sound) {
        this.sound.play(next ? 'tvPowerOn' : 'tvPowerOff');
      }

      if (next) {
        this.tvPowerAnim = 0.05;
        this.tvGlitch = 0.85;
        this._attachChannelToTV(this.activeIdx);
      } else {
        this._forceStopVideo();
        if (this.tvScreen) this.tvScreen.material = this.tvOffMat;
        if (this.tvBounce) this.tvBounce.intensity = 0;
      }
      this._syncMetaBar(this.activeIdx);
    }

    _forceStopVideo() {
      if (this.activeVideoEl) {
        this.activeVideoEl.pause();
      }
    }

    _getOrCreateVideo(project) {
      const fname = project.fallbackFilename || '';
      if (!this.availableVideos.has(fname)) return null;

      if (this.videoPool.has(project.id)) {
        return this.videoPool.get(project.id);
      }
      const video = document.createElement('video');
      const prefix = this._videoBasePrefix || 'public/videos/';
      video.src = prefix + fname;
      video.playsInline = true;
      video.loop = true;
      video.muted = this.videoMuted;
      video.crossOrigin = 'anonymous';
      video.preload = 'auto';

      const THREE = this.THREE;
      const vtex = new THREE.VideoTexture(video);
      vtex.minFilter = THREE.LinearFilter;
      vtex.magFilter = THREE.LinearFilter;
      if (THREE.SRGBColorSpace) vtex.colorSpace = THREE.SRGBColorSpace;
      const vmat = new THREE.MeshStandardMaterial({
        map: vtex,
        emissiveMap: vtex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.9,
        roughness: 0.24,
        metalness: 0.04,
      });

      const entry = { video, vtex, vmat };
      this.videoPool.set(project.id, entry);
      return entry;
    }

    _attachChannelToTV(idx) {
      const p = this.projects[idx];
      if (!p || !this.tvScreen) return;
      this.activeIdx = idx;

      if (!this.tvOn) {
        this.tvScreen.material = this.tvOffMat;
        return;
      }

      if (this.tvBounce) {
        this.tvBounce.color.set(p.color || '#38bdf8');
        this.tvBounce.intensity = 1.6;
      }

      this._forceStopVideo();
      const videoEntry = this._getOrCreateVideo(p);
      if (videoEntry) {
        this.activeVideoEl = videoEntry.video;
        this.activeVideoTex = videoEntry.vtex;
        this.activeVideoEl.muted = this.videoMuted;
        this.tvScreen.material = videoEntry.vmat;
        if (!this.videoPaused) {
          this.activeVideoEl.play().catch(() => {});
        }
      } else {
        this.activeVideoEl = null;
        this.activeVideoTex = null;
        const oldLabel = this.noSignalLabelTex;
        this.noSignalLabelTex = createNoSignalLabelTexture(this.THREE, p);
        if (oldLabel) oldLabel.dispose();
        this.tvStaticMat.uniforms.uLabelTex.value = this.noSignalLabelTex;
        this.tvStaticMat.uniforms.uColor.value.set(p.color || '#38bdf8');
        this.tvStaticMat.uniforms.uPower.value = this.tvPowerAnim;
        this.tvScreen.material = this.tvStaticMat;
      }
      this._syncMetaBar(idx);
    }

    _getTrayDiscTargetWorld(posOut, quatOut) {
      const THREE = this.THREE;
      if (!this.cdTray) return;
      this.scene.updateMatrixWorld(true);
      this.cdTray.getWorldPosition(posOut);
      posOut.y += 0.008;
      quatOut.setFromEuler(new THREE.Euler(0, 0, 0));
    }

    _instantLoadCD(idx) {
      if (idx < 0 || idx >= this.discData.length) return;
      this.discData.forEach((d, i) => {
        if (!d.discObj) return;
        d.discObj.position.copy(d.homePos);
        d.discObj.quaternion.copy(d.homeQuat);
        if (i === idx && this.cdTray) {
          const wp = new this.THREE.Vector3();
          const wq = new this.THREE.Quaternion();
          this._getTrayDiscTargetWorld(wp, wq);
          d.discObj.position.copy(wp);
          d.discObj.quaternion.copy(wq);
        }
      });
      this.loadedDiscIdx = idx;
      this._attachChannelToTV(idx);
    }

    async swapToCD(nextIdx, duringIntro = false) {
      if (nextIdx < 0 || nextIdx >= this.discData.length) return;
      if (this.cdBusy && !duringIntro) return;
      this.cdBusy = true;

      try {
        if (!this.tvOn) {
          this.toggleTVPower(true);
        }

        const prevIdx = this.loadedDiscIdx;
        const THREE = this.THREE;
        const nextEntry = this.discData[nextIdx];

        if (prevIdx === nextIdx) {
          this.tvGlitch = 0.7;
          this._attachChannelToTV(nextIdx);
          this.cdBusy = false;
          return;
        }

        // 1. Open CD_Tray (tray slides out along local +Z)
        if (this.sound) this.sound.play('cdTrayOpen');
        this.trayOpen = true;

        const openTrayDiscPos = new THREE.Vector3();
        const flatQuat = new THREE.Quaternion();
        if (this.cdTray && this.trayOpenPos) {
          await this._tweenValue(380, t => {
            const e = 1 - Math.pow(1 - t, 3);
            this.cdTray.position.lerpVectors(this.trayClosedPos, this.trayOpenPos, e);
            if (prevIdx >= 0 && this.discData[prevIdx] && this.discData[prevIdx].discObj) {
              this._getTrayDiscTargetWorld(openTrayDiscPos, flatQuat);
              this.discData[prevIdx].discObj.position.copy(openTrayDiscPos);
            }
          }, duringIntro);
        }

        // 2. Eject previous disc back to its Jewel Case smoothly
        if (prevIdx >= 0 && this.discData[prevIdx] && this.discData[prevIdx].discObj) {
          const prevDisc = this.discData[prevIdx].discObj;
          const startPos = prevDisc.position.clone();
          const startQuat = prevDisc.quaternion.clone();
          await this._tweenValue(420, t => {
            const e = 1 - Math.pow(1 - t, 3);
            prevDisc.position.lerpVectors(startPos, this.discData[prevIdx].homePos, e);
            prevDisc.position.y += Math.sin(t * Math.PI) * 0.14;
            prevDisc.quaternion.slerpQuaternions(startQuat, this.discData[prevIdx].homeQuat, e);
          }, duringIntro);
        }

        // 3. Lift selected CD_Disc_0X from Jewel Case -> glide onto extended CD_Tray
        if (nextEntry && nextEntry.discObj) {
          this._getTrayDiscTargetWorld(openTrayDiscPos, flatQuat);
          const fromPos = nextEntry.discObj.position.clone();
          const fromQuat = nextEntry.discObj.quaternion.clone();
          await this._tweenValue(480, t => {
            const e = 1 - Math.pow(1 - t, 3);
            nextEntry.discObj.position.lerpVectors(fromPos, openTrayDiscPos, e);
            nextEntry.discObj.position.y += Math.sin(t * Math.PI) * 0.15;
            nextEntry.discObj.quaternion.slerpQuaternions(fromQuat, flatQuat, e);
          }, duringIntro);
          if (this.sound) this.sound.play('cdInsert');
          await this._sleep(110, duringIntro);
        }

        // 4. Retract CD_Tray inward carrying the inserted disc
        if (this.sound) this.sound.play('cdTrayClose');
        this.trayOpen = false;
        if (this.cdTray && this.trayClosedPos) {
          await this._tweenValue(400, t => {
            const e = 1 - Math.pow(1 - t, 2);
            this.cdTray.position.lerpVectors(this.trayOpenPos, this.trayClosedPos, e);
            if (nextEntry && nextEntry.discObj) {
              this._getTrayDiscTargetWorld(openTrayDiscPos, flatQuat);
              nextEntry.discObj.position.copy(openTrayDiscPos);
            }
          }, duringIntro);
        }

        this.loadedDiscIdx = nextIdx;

        // 5. Realistic optical CD spin-up + TV channel switch flicker
        if (this.sound) this.sound.play('cdSpinUp');
        this.discSpinVel = 18.0;
        this.tvGlitch = 1.0;
        await this._sleep(420, duringIntro);
        this._attachChannelToTV(nextIdx);
      } finally {
        this.cdBusy = false;
      }
    }

    async _toggleTrayManually() {
      if (this.cdBusy) return;
      this.cdBusy = true;
      try {
        const nextOpen = !this.trayOpen;
        this.trayOpen = nextOpen;
        if (this.sound) this.sound.play(nextOpen ? 'cdTrayOpen' : 'cdTrayClose');
        const from = this.cdTray.position.clone();
        const to = nextOpen ? this.trayOpenPos : this.trayClosedPos;
        const posW = new this.THREE.Vector3();
        const qW = new this.THREE.Quaternion();
        await this._tweenValue(360, t => {
          const e = 1 - Math.pow(1 - t, 3);
          this.cdTray.position.lerpVectors(from, to, e);
          if (this.loadedDiscIdx >= 0 && this.discData[this.loadedDiscIdx] && this.discData[this.loadedDiscIdx].discObj) {
            this._getTrayDiscTargetWorld(posW, qW);
            this.discData[this.loadedDiscIdx].discObj.position.copy(posW);
          }
        }, false);
      } finally {
        this.cdBusy = false;
      }
    }

    _openTheaterModal() {
      if (!this.theaterDialog) return;
      const p = this.projects[this.activeIdx];
      if (!p) return;

      this.theaterTitle.textContent = `CH ${p.num} · ${p.title}`;
      this.theaterBadge.textContent = `${p.badge || 'Featured Project'} · ${p.fallbackFilename}`;
      this.theaterSub.textContent = p.subtitle || p.short || '';

      if (this.theaterLive) {
        this.theaterLive.href = p.live || '#';
        this.theaterLive.style.display = p.live ? 'inline-flex' : 'none';
      }
      if (this.theaterGit) {
        this.theaterGit.href = p.github || 'https://github.com/Anurag-tiwaricodes';
      }

      if (this.activeVideoEl && this.availableVideos.has(p.fallbackFilename)) {
        const prefix = this._videoBasePrefix || 'public/videos/';
        const mutedAttr = this.videoMuted ? 'muted' : '';
        this.theaterStage.innerHTML = `<video class="memory-lightbox-media" src="${prefix + p.fallbackFilename}" ${mutedAttr} controls autoplay loop playsinline></video>`;
        const modalVid = this.theaterStage.querySelector('video');
        if (modalVid && Number.isFinite(this.activeVideoEl.currentTime)) {
          try { modalVid.currentTime = this.activeVideoEl.currentTime; } catch (e) {}
        }
      } else {
        this.theaterStage.innerHTML = `
          <div class="studio-nosignal-card" style="--tv-acc:${p.color || '#38bdf8'}">
            <div class="studio-nosignal-scan"></div>
            <span class="studio-nosignal-pill">LED CH ${p.num} // NO SIGNAL</span>
            <h3>Drop Demo Video Ready</h3>
            <p>Place your 16:9 screen recording at:</p>
            <code>/public/videos/${p.fallbackFilename}</code>
          </div>
        `;
      }
      this.theaterDialog.showModal();
    }

    _closeTheaterModal() {
      if (!this.theaterDialog) return;
      const vid = this.theaterStage && this.theaterStage.querySelector('video');
      if (vid) vid.pause();
      this.theaterDialog.close();
    }

    _bindPointerEvents() {
      const THREE = this.THREE;
      this.raycaster = new THREE.Raycaster();
      this.ndc = new THREE.Vector2();
      let downPos = null;

      this._onResize = () => this._resizeThree();
      window.addEventListener('resize', this._onResize, { passive: true });

      this._onPointerDown = e => {
        downPos = { x: e.clientX, y: e.clientY };
        if (this.sound) this.sound.unlock();
      };

      this._onPointerMove = e => {
        if (!this.renderer || !this.camera) return;
        const rect = this.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        this.ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.ndc.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
        this.raycaster.setFromCamera(this.ndc, this.camera);

        const hits = this.raycaster.intersectObjects(this.interactives, false);
        let nextHover = hits.length > 0 ? hits[0].object.userData.interact : null;

        // While door is closed, only advertise the door/handle cleanly
        if (this.state === 'door_closed' && nextHover && nextHover.kind !== 'door') {
          nextHover = null;
        }

        if (nextHover) {
          if (nextHover.kind === 'cd' && (!this.hoveredTarget || this.hoveredTarget.idx !== nextHover.idx)) {
            if (this.sound && this.state === 'interactive_360') this.sound.play('cdHover');
          }
          this.hoveredTarget = nextHover;
          this.canvas.style.cursor = 'pointer';
          if (this.tooltip) {
            this.tooltip.textContent = nextHover.label;
            this.tooltip.style.left = `${Math.min(rect.width - 230, Math.max(12, e.clientX - rect.left + 14))}px`;
            this.tooltip.style.top = `${Math.max(54, e.clientY - rect.top - 36)}px`;
            this.tooltip.hidden = false;
          }
        } else {
          this.hoveredTarget = null;
          this.canvas.style.cursor = this.state === 'door_closed' ? 'pointer' : 'grab';
          if (this.tooltip) this.tooltip.hidden = true;
        }
      };

      this._onPointerUp = e => {
        if (!downPos) return;
        const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
        downPos = null;
        if (dist > 6) return;

        const rect = this.canvas.getBoundingClientRect();
        this.ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.ndc.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
        this.raycaster.setFromCamera(this.ndc, this.camera);
        const hits = this.raycaster.intersectObjects(this.interactives, false);
        const hit = hits.length > 0 ? hits[0].object.userData.interact : null;

        if (this.state === 'door_closed') {
          this.runCinematicIntro();
          return;
        }

        if (!hit || this.state !== 'interactive_360') return;

        if (hit.kind === 'door') {
          if (this.sound) this.sound.play('doorOpen');
          this.doorTargetOpen = this.doorTargetOpen > 0.5 ? 0 : 1;
        } else if (hit.kind === 'lamp') {
          this.toggleLamp();
        } else if (hit.kind === 'tv_power') {
          if (hit.root === this.tvRemote && this.sound) this.sound.play('remoteClick');
          this.toggleTVPower();
        } else if (hit.kind === 'cd_eject') {
          this._toggleTrayManually();
        } else if (hit.kind === 'cd' && typeof hit.idx === 'number') {
          this.swapToCD(hit.idx);
        }
      };

      this._onPointerLeave = () => {
        this.hoveredTarget = null;
        if (this.tooltip) this.tooltip.hidden = true;
      };

      this.canvas.addEventListener('pointerdown', this._onPointerDown);
      this.canvas.addEventListener('pointermove', this._onPointerMove, { passive: true });
      this.canvas.addEventListener('pointerup', this._onPointerUp);
      this.canvas.addEventListener('pointerleave', this._onPointerLeave);
    }

    _resizeThree() {
      if (!this.renderer || !this.camera || !this.viewport) return;
      const rect = this.viewport.getBoundingClientRect();
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(340, Math.floor(rect.height));
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    _clampCameraInsideStudio() {
      if (!this.camera || !this.controls) return;
      if (this.state !== 'interactive_360') return;
      // Keep camera & target strictly inside studio room walls (floor y=0.22..2.58, x/z=[-2.06..2.06])
      this.controls.target.x = Math.max(-1.65, Math.min(1.65, this.controls.target.x));
      this.controls.target.y = Math.max(0.22, Math.min(2.05, this.controls.target.y));
      this.controls.target.z = Math.max(-1.92, Math.min(1.45, this.controls.target.z));
      this.camera.position.x = Math.max(-2.06, Math.min(2.06, this.camera.position.x));
      this.camera.position.y = Math.max(0.22, Math.min(2.58, this.camera.position.y));
      this.camera.position.z = Math.max(-2.06, Math.min(2.06, this.camera.position.z));
    }

    _render(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - (this._lastTime || now)) / 1000));
      this._lastTime = now;

      // Smooth 1.0s Light/Dark Theme Sync for Window Sunlight, Night Sky & Glowing City Windows
      if (typeof this.themeTarget === 'number') {
        const diff = this.themeTarget - this.themeBlend;
        if (Math.abs(diff) > 0.001) {
          this.themeBlend += diff * Math.min(1, dt * 3.8);
        } else {
          this.themeBlend = this.themeTarget;
        }
        this._applyThemeAtmosphere(this.themeBlend, now * 0.001);
      }

      if (this.mixer) {
        this.mixer.update(dt);
      }

      // Smooth door pivot swing (+1.42 rad around hinge Y axis swings cleanly inward)
      if (this.doorPivot) {
        this.doorOpenProgress += (this.doorTargetOpen - this.doorOpenProgress) * Math.min(1, dt * 4.5);
        this.doorPivot.rotation.y = this.doorOpenProgress * 1.42;
      }

      // Smooth Lamp_Switch physical rocker toggle
      if (this.lampSwitch) {
        const targetSw = this.lampOn ? 1 : 0;
        this.lampSwitchProgress += (targetSw - this.lampSwitchProgress) * Math.min(1, dt * 14.0);
        this.lampSwitch.rotation.x = -0.18 + (1 - this.lampSwitchProgress) * 0.36;
      }

      // Subtle hover float on desk discs (excluding active disc inside tray)
      this.discData.forEach(d => {
        if (!d.discObj || this.cdBusy || d.idx === this.loadedDiscIdx) return;
        const hovered = this.hoveredTarget && this.hoveredTarget.kind === 'cd' && this.hoveredTarget.idx === d.idx;
        d.hoverAmt += ((hovered ? 1 : 0) - d.hoverAmt) * Math.min(1, dt * 12.0);
        d.discObj.position.y = d.homePos.y + d.hoverAmt * 0.015;
      });

      // Disc spin deceleration when running
      if (this.loadedDiscIdx >= 0 && this.discSpinVel > 0.2 && this.discData[this.loadedDiscIdx] && this.discData[this.loadedDiscIdx].discObj) {
        this.discData[this.loadedDiscIdx].discObj.rotation.y += this.discSpinVel * dt;
        this.discSpinVel = Math.max(2.2, this.discSpinVel * (1 - dt * 1.1));
      }

      // TV Power & Static Shader Uniforms
      const targetPwr = this.tvOn ? 1 : 0;
      this.tvPowerAnim += (targetPwr - this.tvPowerAnim) * Math.min(1, dt * 6.5);
      if (this.tvGlitch > 0.01) this.tvGlitch *= Math.max(0, 1 - dt * 5.0);
      if (this.tvStaticMat) {
        this.tvStaticMat.uniforms.uTime.value = now * 0.001;
        this.tvStaticMat.uniforms.uPower.value = this.tvPowerAnim;
        this.tvStaticMat.uniforms.uGlitch.value = this.tvGlitch;
      }
      if (this.activeVideoTex && this.activeVideoEl && this.activeVideoEl.readyState >= 2) {
        this.activeVideoTex.needsUpdate = true;
      }

      // Camera Preset Lerp
      if (this.camLerp && this.controls) {
        this.camLerp.t = Math.min(1, this.camLerp.t + dt * 1.65);
        const e = 1 - Math.pow(1 - this.camLerp.t, 3);
        this.camera.position.lerpVectors(this.camLerp.fromPos, this.camLerp.toPos, e);
        this.controls.target.lerpVectors(this.camLerp.fromTgt, this.camLerp.toTgt, e);
        if (this.camLerp.t >= 1) this.camLerp = null;
      }

      if (this.controls && this.controls.enabled && this.state === 'interactive_360') {
        this.controls.update();
      }
      this._clampCameraInsideStudio();

      if (this.renderer && this.scene && this.camera) {
        this.renderer.render(this.scene, this.camera);
      }
    }

    _startLoop() {
      const tick = now => {
        if (!this.isVisible) {
          this.rafId = null;
          return;
        }
        this._render(now);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    destroy() {
      this.introAbort = true;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this.io) this.io.disconnect();
      if (this.themeObserver) this.themeObserver.disconnect();
      window.removeEventListener('resize', this._onResize);
      if (this.canvas) {
        this.canvas.removeEventListener('pointerdown', this._onPointerDown);
        this.canvas.removeEventListener('pointermove', this._onPointerMove);
        this.canvas.removeEventListener('pointerup', this._onPointerUp);
        this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
      }
      this.videoPool.forEach(entry => {
        entry.video.pause();
        entry.video.src = '';
        entry.vtex.dispose();
        entry.vmat.dispose();
      });
      this.videoPool.clear();
      if (this.noSignalLabelTex) this.noSignalLabelTex.dispose();
      if (this.tvStaticMat) this.tvStaticMat.dispose();
      if (this.tvOffMat) this.tvOffMat.dispose();
      if (this.envRT) this.envRT.dispose();
      if (this.pmrem) this.pmrem.dispose();
      if (this.dracoLoader) this.dracoLoader.dispose();
      if (this.controls) this.controls.dispose();
      if (this.scene) {
        this.scene.traverse(obj => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach(m => m && m.dispose && m.dispose());
          }
        });
      }
      if (this.renderer) this.renderer.dispose();
    }
  }

  global.PortfolioEffects = global.PortfolioEffects || {};
  global.PortfolioEffects.ThreeDProjectRoom = ThreeDProjectRoom;
})(window);
