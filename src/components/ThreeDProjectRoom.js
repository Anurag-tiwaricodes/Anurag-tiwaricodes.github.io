/**
 * ThreeDProjectRoom — Interactive 3D Developer Studio Room with LED Television & Minecraft-Style Project Dice
 * - Click room to step inside toward the desk & LED setup (or toggle Overview / Desk View & drag to orbit).
 * - Click any 3D Project Dice resting on the desk rack to pick it up in a tactile block-placement arc and drop it onto the Dock Pad.
 * - Putting a Dice in the dock switches the 3D LED Television channel and plays a live animated showcase of that project.
 */
(function (global) {
  'use strict';

  const DEFAULT_CONFIG = {
    projects: [],
    onInspect: null,
  };

  const THREE_URLS = [
    'https://cdn.jsdelivr.net/npm/three@0.164.0/build/three.module.min.js',
    'https://unpkg.com/three@0.164.0/build/three.module.min.js',
  ];

  async function loadThreeModule() {
    for (const url of THREE_URLS) {
      try {
        const mod = await import(url);
        if (mod && mod.Scene) return mod;
      } catch (e) {
        // try next CDN
      }
    }
    return null;
  }

  function makeVoxelTexture(THREE, project, idx) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const accent = project.color || '#38bdf8';

    // Pixelated obsidian block base (Minecraft-inspired block framing)
    ctx.fillStyle = '#121622';
    ctx.fillRect(0, 0, 128, 128);

    // Subtle pixel bevel noise
    for (let y = 0; y < 128; y += 8) {
      for (let x = 0; x < 128; x += 8) {
        const edge = x < 8 || y < 8 || x >= 120 || y >= 120;
        if (edge) {
          ctx.fillStyle = accent;
          ctx.globalAlpha = 0.88;
          ctx.fillRect(x, y, 8, 8);
        } else if (x < 16 || y < 16 || x >= 112 || y >= 112) {
          ctx.fillStyle = '#1d2436';
          ctx.globalAlpha = 1;
          ctx.fillRect(x, y, 8, 8);
        } else if (((x / 8 + y / 8) % 2) === 0) {
          ctx.fillStyle = '#151b2b';
          ctx.globalAlpha = 0.7;
          ctx.fillRect(x, y, 8, 8);
        }
      }
    }
    ctx.globalAlpha = 1;

    // Inner glowing cartridge core
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 88, 88);

    ctx.fillStyle = '#090c14';
    ctx.fillRect(24, 24, 80, 80);

    // Die pips / channel number
    ctx.fillStyle = accent;
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(project.num || String(idx + 1).padStart(2, '0'), 64, 54);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.fillText((project.shortTag || project.title).slice(0, 10).toUpperCase(), 64, 86);

    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  class LedScreenRenderer {
    constructor() {
      this.canvas = document.createElement('canvas');
      this.canvas.width = 1024;
      this.canvas.height = 576;
      this.ctx = this.canvas.getContext('2d');
      this.project = null;
      this.switchFlash = 0;
    }

    setProject(project) {
      this.project = project;
      this.switchFlash = 1.0;
    }

    draw(t) {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const p = this.project;
      const accent = (p && p.color) || '#38bdf8';

      // Deep OLED black canvas
      ctx.fillStyle = '#060911';
      ctx.fillRect(0, 0, w, h);

      // Soft ambient LED glow
      const bgGrad = ctx.createRadialGradient(w * 0.72, h * 0.28, 30, w * 0.5, h * 0.5, w * 0.72);
      bgGrad.addColorStop(0, accent + '2e');
      bgGrad.addColorStop(1, 'rgba(6, 9, 17, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Top LED channel header
      ctx.fillStyle = '#0d1322';
      ctx.fillRect(0, 0, w, 68);
      ctx.fillStyle = accent;
      ctx.fillRect(0, 66, w, 2);

      // Channel indicator dot + title
      ctx.beginPath();
      ctx.arc(38, 34, 7, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 24px "Space Grotesk", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(p ? `CH ${p.num} · ${p.title}` : 'INSERT PROJECT DICE', 58, 35);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 17px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(p ? (p.badge || 'LIVE REEL').toUpperCase() : 'DOCK STANDBY', w - 34, 35);

      if (!p) {
        ctx.fillStyle = '#64748b';
        ctx.font = '600 28px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('PICK UP A PROJECT DICE TO PLAY', w / 2, h / 2);
        return;
      }

      // Left description column
      ctx.textAlign = 'left';
      ctx.fillStyle = accent;
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText(p.role || 'Project Reel', 44, 114);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 26px "Inter", sans-serif';
      this._wrapText(ctx, p.short || '', 44, 156, 440, 36);

      // Stack chips inside LED screen
      let chipX = 44;
      let chipY = 300;
      const stack = (p.stack || []).slice(0, 5);
      ctx.font = '600 16px "JetBrains Mono", monospace';
      stack.forEach(item => {
        const tw = ctx.measureText(item).width + 24;
        if (chipX + tw > 480) {
          chipX = 44;
          chipY += 42;
        }
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(chipX, chipY, tw, 32, 8) : ctx.rect(chipX, chipY, tw, 32);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(item, chipX + 12, chipY + 17);
        chipX += tw + 10;
      });

      // Key highlights on bottom-left
      const bullets = (p.highlights || []).slice(0, 2);
      ctx.font = '500 16px "Inter", sans-serif';
      bullets.forEach((b, idx) => {
        ctx.fillStyle = accent;
        ctx.fillText('▸', 44, 412 + idx * 44);
        ctx.fillStyle = '#94a3b8';
        this._wrapText(ctx, b.slice(0, 56), 68, 412 + idx * 44, 416, 22);
      });

      // Right Live Animated Simulation Stage inside the TV!
      const rx = 524;
      const ry = 104;
      const rw = 456;
      const rh = 420;
      ctx.fillStyle = '#090d18';
      ctx.strokeStyle = accent + '66';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(rx, ry, rw, rh, 16) : ctx.rect(rx, ry, rw, rh);
      ctx.fill();
      ctx.stroke();

      this._drawProjectScene(ctx, p.id, rx, ry, rw, rh, accent, t);

      // Subtle LED scanlines & channel switch burst
      ctx.fillStyle = 'rgba(255,255,255,0.018)';
      for (let sy = 70; sy < h; sy += 6) {
        ctx.fillRect(0, sy, w, 1);
      }

      if (this.switchFlash > 0.02) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(this.switchFlash * 0.55).toFixed(2)})`;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = accent;
        ctx.fillRect(0, (1 - this.switchFlash) * h, w, 8);
        this.switchFlash *= 0.84;
      }
    }

    _drawProjectScene(ctx, id, x, y, w, h, accent, t) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 2, y + 2, w - 4, h - 4);
      ctx.clip();

      if (id === 'loglens') {
        // Animated log parser + Vega-Lite severity bars
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 15px "JetBrains Mono", monospace';
        ctx.fillText('10,482 RAW LOGS -> 3 CLUSTERED TRIGGERS', x + 22, y + 32);

        const bars = [0.85, 0.52, 0.72, 0.38, 0.94, 0.44, 0.68, 0.31, 0.58];
        bars.forEach((v, i) => {
          const bh = (Math.sin(t * 2.2 + i * 0.7) * 0.16 + v) * 145;
          const bx = x + 24 + i * 46;
          const by = y + 224 - bh;
          ctx.fillStyle = i === 4 ? '#f43f5e' : accent;
          ctx.fillRect(bx, by, 30, bh);
        });

        // Streaming log cluster rows
        const rows = [
          'CLUSTER #1 [CRITICAL] db-pool exhaustion (89%)',
          'CLUSTER #2 [WARN] auth-gateway latency +340ms',
          'CLUSTER #3 [INFO] cache warm retry burst',
        ];
        rows.forEach((r, idx) => {
          const offset = ((t * 1.4 + idx) % 3) === idx ? 4 : 0;
          ctx.fillStyle = idx === 0 ? 'rgba(244,63,94,0.16)' : 'rgba(56,189,248,0.1)';
          ctx.fillRect(x + 22, y + 252 + idx * 48 + offset, w - 44, 38);
          ctx.fillStyle = idx === 0 ? '#fda4af' : '#cbd5e1';
          ctx.font = '500 14px "JetBrains Mono", monospace';
          ctx.fillText(r, x + 34, y + 272 + idx * 48 + offset);
        });
      } else if (id === 'oncall') {
        // Alert -> Hindsight Memory -> Groq Resolution flow
        const step = Math.floor(t * 0.9) % 3;
        const nodes = [
          { title: '1. LIVE INCIDENT', msg: '502 Bad Gateway · /api/checkout', c: '#fb7185' },
          { title: '2. HINDSIGHT MEMORY MATCH', msg: '94% match -> Outage #42 (2 weeks ago)', c: '#38bdf8' },
          { title: '3. GROQ SUGGESTED FIX', msg: 'Increase pg pool max & rollback worker', c: '#34d399' },
        ];
        nodes.forEach((nd, i) => {
          const ny = y + 34 + i * 124;
          const active = i <= step;
          ctx.fillStyle = active ? nd.c + '22' : 'rgba(255,255,255,0.03)';
          ctx.strokeStyle = active ? nd.c : 'rgba(255,255,255,0.12)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(x + 26, ny, w - 52, 92, 12) : ctx.rect(x + 26, ny, w - 52, 92);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = nd.c;
          ctx.font = 'bold 15px "JetBrains Mono", monospace';
          ctx.fillText(nd.title, x + 44, ny + 32);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '500 16px "Inter", sans-serif';
          ctx.fillText(nd.msg, x + 44, ny + 62);
        });
      } else if (id === 'axiom') {
        // Physics derivation check + rotating orbital diagram
        ctx.fillStyle = '#fbbf24';
        ctx.font = '600 16px "JetBrains Mono", monospace';
        ctx.fillText('DERIVATION VERIFIER · 3D ORBIT SYNC', x + 22, y + 32);

        const cx = x + w * 0.5;
        const cy = y + 185;
        ctx.strokeStyle = 'rgba(251,191,36,0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 130, 56, 0.22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx, cy, 56, 118, -0.35, 0, Math.PI * 2);
        ctx.stroke();

        const ox = cx + Math.cos(t * 2.1) * 130;
        const oy = cy + Math.sin(t * 2.1) * 56;
        ctx.beginPath();
        ctx.arc(ox, oy, 11, 0, Math.PI * 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();

        ctx.fillStyle = '#34d399';
        ctx.font = '600 16px "JetBrains Mono", monospace';
        ctx.fillText('Step 1: F = GMm / r^2   [VERIFIED]', x + 32, y + 345);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText('Step 2: v = sqrt(GM / r) [SIM LINKED]', x + 32, y + 382);
      } else {
        // Open Source & Security PR matrix
        ctx.fillStyle = accent;
        ctx.font = '600 16px "JetBrains Mono", monospace';
        ctx.fillText('UPSTREAM PULL REQUESTS · VERIFIED', x + 22, y + 32);

        const prs =
          id === 'oss-flagship'
            ? [
                '✔ checkstyle/checkstyle#23537 [MERGED]',
                '✔ mitmproxy/mitmproxy#8694 [MERGED]',
                '✔ Git AST & FlowMenu fixes accepted',
              ]
            : [
                '✔ LeadOrbit#905 OAuth verified email [L2]',
                '✔ gitcompare#66 CSV formula guard [L2]',
                '✔ DineOS#66 Razorpay idempotency [L2]',
                '✔ Smart-Link#149 UTC bucketing [L2]',
              ];
        prs.forEach((line, idx) => {
          const pulse = Math.sin(t * 2.5 - idx) > 0.3 ? 1 : 0.82;
          ctx.globalAlpha = pulse;
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.fillRect(x + 22, y + 66 + idx * 78, w - 44, 58);
          ctx.fillStyle = '#34d399';
          ctx.fillRect(x + 22, y + 66 + idx * 78, 5, 58);
          ctx.fillStyle = '#f1f5f9';
          ctx.font = '600 16px "JetBrains Mono", monospace';
          ctx.fillText(line, x + 42, y + 96 + idx * 78);
        });
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    }

    _wrapText(ctx, text, x, y, maxW, lineH) {
      const words = text.split(' ');
      let line = '';
      let currY = y;
      for (let i = 0; i < words.length; i++) {
        const test = line + words[i] + ' ';
        if (ctx.measureText(test).width > maxW && i > 0) {
          ctx.fillText(line.trim(), x, currY);
          line = words[i] + ' ';
          currY += lineH;
        } else {
          line = test;
        }
      }
      if (line.trim()) ctx.fillText(line.trim(), x, currY);
    }
  }

  class ThreeDProjectRoom {
    constructor(container, userConfig = {}) {
      this.container = typeof container === 'string' ? document.querySelector(container) : container;
      if (!this.container) return;

      this.config = { ...DEFAULT_CONFIG, ...userConfig };
      this.projects = this.config.projects.slice(0, 5);
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.isVisible = true;
      this.insideRoom = false;
      this.activeIdx = 0;
      this.hoveredIdx = -1;
      this.rafId = null;

      this.camState = {
        yaw: 0.42,
        pitch: 0.36,
        targetYaw: 0.42,
        targetPitch: 0.36,
        dist: 10.4,
        targetDist: 10.4,
        lookY: 1.55,
        targetLookY: 1.55,
      };
      this.drag = { active: false, moved: false, lastX: 0, lastY: 0 };

      this.ledRenderer = new LedScreenRenderer();
      if (this.projects[0]) {
        this.ledRenderer.setProject(this.projects[0]);
      }

      this._initDOM();
      this._initObserver();
      this._bindControls();
      this._bootEngine();
    }

    _initDOM() {
      this.container.classList.add('room-shell');
      const pills = this.projects
        .map(
          (p, i) => `
          <button class="room-die-btn ${i === 0 ? 'is-active' : ''}" type="button" data-die-idx="${i}">
            <span class="room-die-dot" style="background:${p.color || '#38bdf8'}"></span>
            <span>${p.num} · ${p.title}</span>
          </button>`
        )
        .join('');

      this.container.innerHTML = `
        <div class="room-viewport" id="roomViewport">
          <canvas class="room-canvas" aria-label="Interactive 3D developer studio room with LED TV and project dice"></canvas>

          <div class="room-hud-top">
            <div class="room-status" id="roomStatusPill">
              <span class="room-live-dot"></span>
              <span id="roomChannelText">LED CH 01 · LogLens</span>
            </div>
            <div class="room-cam-actions">
              <button class="room-cam-btn" id="roomStepBtn" type="button">Step Inside Room →</button>
            </div>
          </div>

          <div class="room-tooltip" id="roomTooltip" hidden></div>

          <div class="room-entry-prompt" id="roomEntryPrompt">
            <span>Click anywhere in the 3D room to zoom to the desk · Pick up any Dice to switch the LED Television</span>
          </div>
        </div>

        <div class="room-console-bar">
          <div class="room-dice-tray" role="group" aria-label="Pick up a project dice">
            ${pills}
          </div>
          <div class="room-reel-actions">
            <button class="btn primary small" id="roomInspectBtn" type="button">Case Study</button>
            <a class="btn ghost small" id="roomLiveLink" href="#" target="_blank" rel="noopener">Live Demo ↗</a>
            <a class="btn ghost small" id="roomGitLink" href="#" target="_blank" rel="noopener">GitHub ↗</a>
          </div>
        </div>
      `;

      this.viewport = this.container.querySelector('#roomViewport');
      this.canvas = this.container.querySelector('.room-canvas');
      this.stepBtn = this.container.querySelector('#roomStepBtn');
      this.entryPrompt = this.container.querySelector('#roomEntryPrompt');
      this.tooltip = this.container.querySelector('#roomTooltip');
      this.channelText = this.container.querySelector('#roomChannelText');
      this.inspectBtn = this.container.querySelector('#roomInspectBtn');
      this.liveLink = this.container.querySelector('#roomLiveLink');
      this.gitLink = this.container.querySelector('#roomGitLink');
      this.dieBtns = Array.from(this.container.querySelectorAll('.room-die-btn'));

      this._syncMetaBar(0);
    }

    _syncMetaBar(idx) {
      const p = this.projects[idx];
      if (!p) return;
      this.activeIdx = idx;
      if (this.channelText) this.channelText.textContent = `LED CH ${p.num} · ${p.title}`;
      this.dieBtns.forEach((btn, i) => btn.classList.toggle('is-active', i === idx));
      if (this.liveLink) {
        if (p.live) {
          this.liveLink.href = p.live;
          this.liveLink.style.display = 'inline-flex';
        } else {
          this.liveLink.style.display = 'none';
        }
      }
      if (this.gitLink) {
        this.gitLink.href = p.github || 'https://github.com/Anurag-tiwaricodes';
      }
    }

    _setRoomFocus(inside) {
      this.insideRoom = inside;
      if (inside) {
        this.camState.targetYaw = 0.03;
        this.camState.targetPitch = 0.16;
        this.camState.targetDist = 6.35;
        this.camState.targetLookY = 2.02;
        if (this.stepBtn) this.stepBtn.textContent = '← Overview';
        if (this.entryPrompt) this.entryPrompt.classList.add('is-hidden');
      } else {
        this.camState.targetYaw = 0.42;
        this.camState.targetPitch = 0.36;
        this.camState.targetDist = 10.4;
        this.camState.targetLookY = 1.55;
        if (this.stepBtn) this.stepBtn.textContent = 'Step Inside Room →';
        if (this.entryPrompt) this.entryPrompt.classList.remove('is-hidden');
      }
    }

    _initObserver() {
      if (!('IntersectionObserver' in window)) return;
      this.io = new IntersectionObserver(
        entries => {
          this.isVisible = entries[0].isIntersecting;
          if (this.isVisible && !this.rafId && this.mode) {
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

    _bindControls() {
      if (this.stepBtn) {
        this.stepBtn.addEventListener('click', e => {
          e.stopPropagation();
          this._setRoomFocus(!this.insideRoom);
        });
      }

      this.dieBtns.forEach((btn, i) => {
        btn.addEventListener('click', () => {
          if (!this.insideRoom) this._setRoomFocus(true);
          this.selectDice(i);
        });
      });

      if (this.inspectBtn) {
        this.inspectBtn.addEventListener('click', () => {
          const p = this.projects[this.activeIdx];
          if (p && typeof this.config.onInspect === 'function') {
            this.config.onInspect(p);
          }
        });
      }
    }

    async _bootEngine() {
      const THREE = await loadThreeModule();
      if (THREE) {
        this.THREE = THREE;
        this.mode = 'webgl';
        this._setupThreeRoom();
      } else {
        this.mode = '2d';
        this._setupFallback2D();
      }
      this._render(0);
      if (this.isVisible) {
        this._startLoop();
      }
    }

    _setupThreeRoom() {
      const THREE = this.THREE;
      const renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer = renderer;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#090d16');
      scene.fog = new THREE.Fog('#090d16', 14, 28);
      this.scene = scene;

      const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 60);
      this.camera = camera;

      // Studio lighting
      const hemi = new THREE.HemisphereLight('#dbeafe', '#1e293b', 0.9);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight('#f8fafc', 1.25);
      keyLight.position.set(4.5, 7.5, 5.5);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      scene.add(keyLight);

      const activeColor = (this.projects[0] && this.projects[0].color) || '#38bdf8';
      this.tvLight = new THREE.PointLight(activeColor, 2.8, 9);
      this.tvLight.position.set(0, 2.35, -0.9);
      scene.add(this.tvLight);

      const lampLight = new THREE.PointLight('#fbbf24', 1.2, 6.5);
      lampLight.position.set(-2.9, 2.6, -1.2);
      scene.add(lampLight);

      // Room Floor & Architectural Walls
      const floorGeo = new THREE.PlaneGeometry(14, 12);
      const floorMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.78, metalness: 0.12 });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      const grid = new THREE.GridHelper(12, 18, '#1e293b', '#172033');
      grid.position.y = 0.01;
      scene.add(grid);

      const wallMat = new THREE.MeshStandardMaterial({ color: '#141b2d', roughness: 0.88 });
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.5, 5.6, 0.25), wallMat);
      backWall.position.set(0, 2.8, -2.55);
      backWall.receiveShadow = true;
      scene.add(backWall);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.6, 8.2), wallMat);
      leftWall.position.set(-5.15, 2.8, 1.45);
      leftWall.receiveShadow = true;
      scene.add(leftWall);

      // Acoustic timber slats behind TV
      const slatMat = new THREE.MeshStandardMaterial({ color: '#272024', roughness: 0.7 });
      for (let i = -8; i <= 8; i++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.4, 0.08), slatMat);
        slat.position.set(i * 0.42, 2.5, -2.38);
        scene.add(slat);
      }

      // Studio Desk
      const deskMat = new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.55, metalness: 0.08 });
      const deskTop = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.18, 2.5), deskMat);
      deskTop.position.set(0, 1.15, -0.75);
      deskTop.castShadow = true;
      deskTop.receiveShadow = true;
      scene.add(deskTop);

      const legMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.6 });
      [
        [-2.85, 0.57, -1.75],
        [2.85, 0.57, -1.75],
        [-2.85, 0.57, 0.25],
        [2.85, 0.57, 0.25],
      ].forEach(([lx, ly, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.14, 0.14), legMat);
        leg.position.set(lx, ly, lz);
        leg.castShadow = true;
        scene.add(leg);
      });

      // Warm studio desk lamp on left
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.08, 16), legMat);
      lampBase.position.set(-2.6, 1.28, -1.35);
      scene.add(lampBase);
      const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 10), legMat);
      lampStem.position.set(-2.6, 1.76, -1.35);
      scene.add(lampStem);
      const lampShade = new THREE.Mesh(
        new THREE.ConeGeometry(0.26, 0.3, 16),
        new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#f59e0b', emissiveIntensity: 0.65 })
      );
      lampShade.position.set(-2.45, 2.25, -1.3);
      lampShade.rotation.z = -0.35;
      scene.add(lampShade);

      // Large Widescreen LED Television elevated cleanly above the docked Dice
      const tvGroup = new THREE.Group();
      tvGroup.position.set(0, 2.9, -1.78);
      scene.add(tvGroup);

      // LED Ambient Backlight Halo Frame
      this.ledHaloMat = new THREE.MeshBasicMaterial({ color: activeColor, transparent: true, opacity: 0.42 });
      const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.45, 2.52), this.ledHaloMat);
      haloMesh.position.z = -0.14;
      tvGroup.add(haloMesh);

      // Bezel + Stand
      const bezelMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35, metalness: 0.65 });
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(4.18, 2.36, 0.14), bezelMat);
      bezel.castShadow = true;
      tvGroup.add(bezel);

      const tvNeck = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.72, 0.12), bezelMat);
      tvNeck.position.set(0, -1.36, -0.02);
      tvGroup.add(tvNeck);
      const tvFoot = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.52), bezelMat);
      tvFoot.position.set(0, -1.68, 0.08);
      tvGroup.add(tvFoot);

      // Live Dynamic LED Screen Mesh
      this.ledTexture = new THREE.CanvasTexture(this.ledRenderer.canvas);
      if (THREE.SRGBColorSpace) this.ledTexture.colorSpace = THREE.SRGBColorSpace;
      const screenMat = new THREE.MeshBasicMaterial({ map: this.ledTexture });
      const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.96, 2.18), screenMat);
      screenMesh.position.z = 0.078;
      tvGroup.add(screenMesh);

      // Console Dock Pedestal (where Minecraft project dice locks onto)
      this.dockPos = new THREE.Vector3(0, 1.25, -0.32);
      const dockBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.08, 0.92),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.7 })
      );
      dockBase.position.copy(this.dockPos);
      scene.add(dockBase);

      this.dockGlowMat = new THREE.MeshBasicMaterial({ color: activeColor, transparent: true, opacity: 0.78 });
      const dockRing = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.095, 0.76), this.dockGlowMat);
      dockRing.position.copy(this.dockPos);
      scene.add(dockRing);

      // Expanding pulse ring on dice landing
      this.pulseMat = new THREE.MeshBasicMaterial({ color: activeColor, transparent: true, opacity: 0, side: THREE.DoubleSide });
      this.pulseRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.54, 4), this.pulseMat);
      this.pulseRing.rotation.x = -Math.PI / 2;
      this.pulseRing.rotation.z = Math.PI / 4;
      this.pulseRing.position.set(this.dockPos.x, 1.31, this.dockPos.z);
      scene.add(this.pulseRing);

      // 5 Voxel Project Dice sitting on the Desk Rack (and Dice 0 starting in the Dock!)
      const rackSlots = [
        new THREE.Vector3(-2.15, 1.51, -0.15),
        new THREE.Vector3(-1.35, 1.51, -0.15),
        new THREE.Vector3(1.35, 1.51, -0.15),
        new THREE.Vector3(2.15, 1.51, -0.15),
        new THREE.Vector3(2.15, 1.51, -0.88),
      ];
      this.dockSlotPos = new THREE.Vector3(0, 1.57, -0.32);

      const wireGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.62, 0.62, 0.62));
      this.wireMat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92 });
      this.hoverWire = new THREE.LineSegments(wireGeo, this.wireMat);
      this.hoverWire.visible = false;
      scene.add(this.hoverWire);

      this.diceObjs = this.projects.map((proj, idx) => {
        const tex = makeVoxelTexture(THREE, proj, idx);
        const geo = new THREE.BoxGeometry(0.54, 0.54, 0.54);
        const mat = new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.36,
          metalness: 0.25,
          emissive: new THREE.Color(proj.color || '#38bdf8'),
          emissiveIntensity: idx === 0 ? 0.22 : 0.05,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.diceIndex = idx;

        const home = rackSlots[idx] || new THREE.Vector3(idx - 2, 1.51, -0.15);
        const startPos = idx === 0 ? this.dockSlotPos.clone() : home.clone();
        mesh.position.copy(startPos);
        scene.add(mesh);

        return {
          idx,
          mesh,
          homePos: home,
          fromPos: startPos.clone(),
          toPos: startPos.clone(),
          animT: 1,
          inDock: idx === 0,
        };
      });

      this.raycaster = new THREE.Raycaster();
      this.pointerNDC = new THREE.Vector2();

      this._bindThreeEvents();
      this._resizeThree();
    }

    _bindThreeEvents() {
      this._onResize = () => this._resizeThree();
      window.addEventListener('resize', this._onResize, { passive: true });

      this._onPointerDown = e => {
        this.drag.active = true;
        this.drag.moved = false;
        this.drag.lastX = e.clientX;
        this.drag.lastY = e.clientY;
      };

      this._onPointerMove = e => {
        const rect = this.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        if (this.drag.active) {
          const dx = e.clientX - this.drag.lastX;
          const dy = e.clientY - this.drag.lastY;
          if (Math.hypot(dx, dy) > 4) this.drag.moved = true;
          this.drag.lastX = e.clientX;
          this.drag.lastY = e.clientY;
          this.camState.targetYaw = Math.max(-0.78, Math.min(0.78, this.camState.targetYaw - dx * 0.0055));
          this.camState.targetPitch = Math.max(0.1, Math.min(0.58, this.camState.targetPitch + dy * 0.004));
          return;
        }

        // Raycast hover detection on Dice
        this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointerNDC.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
        this.raycaster.setFromCamera(this.pointerNDC, this.camera);
        const hits = this.raycaster.intersectObjects(this.diceObjs.map(d => d.mesh), false);
        if (hits.length > 0) {
          const idx = hits[0].object.userData.diceIndex;
          this.hoveredIdx = idx;
          this.canvas.style.cursor = 'pointer';
          if (this.tooltip && this.projects[idx]) {
            const p = this.projects[idx];
            this.tooltip.textContent = idx === this.activeIdx ? `Playing: ${p.title}` : `Pick up "${p.title}" → Place in LED Dock`;
            this.tooltip.style.left = `${Math.min(rect.width - 220, Math.max(12, e.clientX - rect.left + 14))}px`;
            this.tooltip.style.top = `${Math.max(54, e.clientY - rect.top - 36)}px`;
            this.tooltip.hidden = false;
          }
        } else {
          this.hoveredIdx = -1;
          this.canvas.style.cursor = this.insideRoom ? 'grab' : 'pointer';
          if (this.tooltip) this.tooltip.hidden = true;
        }
      };

      this._onPointerUp = e => {
        if (!this.drag.active) return;
        const wasMoved = this.drag.moved;
        this.drag.active = false;
        if (wasMoved) return;

        // Click to step inside room OR pick-and-place clicked Dice!
        const rect = this.canvas.getBoundingClientRect();
        this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointerNDC.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
        this.raycaster.setFromCamera(this.pointerNDC, this.camera);
        const hits = this.raycaster.intersectObjects(this.diceObjs.map(d => d.mesh), false);

        if (hits.length > 0) {
          const idx = hits[0].object.userData.diceIndex;
          if (!this.insideRoom) this._setRoomFocus(true);
          this.selectDice(idx);
        } else if (!this.insideRoom) {
          this._setRoomFocus(true);
        }
      };

      this._onPointerLeave = () => {
        this.drag.active = false;
        this.hoveredIdx = -1;
        if (this.tooltip) this.tooltip.hidden = true;
      };

      this.canvas.addEventListener('pointerdown', this._onPointerDown);
      window.addEventListener('pointermove', this._onPointerMove, { passive: true });
      window.addEventListener('pointerup', this._onPointerUp);
      this.canvas.addEventListener('pointerleave', this._onPointerLeave);
    }

    selectDice(nextIdx) {
      if (nextIdx < 0 || nextIdx >= this.projects.length) return;
      if (this.mode === 'webgl' && this.diceObjs) {
        this.diceObjs.forEach((d, i) => {
          if (i === nextIdx) {
            d.fromPos.copy(d.mesh.position);
            d.toPos.copy(this.dockSlotPos);
            d.animT = 0;
            d.inDock = true;
            d.mesh.material.emissiveIntensity = 0.28;
          } else if (d.inDock || i === this.activeIdx) {
            d.fromPos.copy(d.mesh.position);
            d.toPos.copy(d.homePos);
            d.animT = 0;
            d.inDock = false;
            d.mesh.material.emissiveIntensity = 0.05;
          }
        });

        // Switch TV color & LED backlight + ring pulse
        const color = (this.projects[nextIdx] && this.projects[nextIdx].color) || '#38bdf8';
        if (this.tvLight) this.tvLight.color.set(color);
        if (this.ledHaloMat) this.ledHaloMat.color.set(color);
        if (this.dockGlowMat) this.dockGlowMat.color.set(color);
        if (this.pulseMat) {
          this.pulseMat.color.set(color);
          this.pulseMat.opacity = 0.95;
          this.pulseRing.scale.set(1, 1, 1);
        }
      }

      this.ledRenderer.setProject(this.projects[nextIdx]);
      this._syncMetaBar(nextIdx);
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

    _setupFallback2D() {
      this._onFallbackClick = () => {
        if (!this.insideRoom) this._setRoomFocus(true);
      };
      this.canvas.addEventListener('click', this._onFallbackClick);
    }

    _render(now) {
      const t = now * 0.001;
      this.ledRenderer.draw(t);

      if (this.mode === 'webgl' && this.renderer) {
        if (this.ledTexture) this.ledTexture.needsUpdate = true;

        // Smooth camera interpolation
        this.camState.yaw += (this.camState.targetYaw - this.camState.yaw) * 0.08;
        this.camState.pitch += (this.camState.targetPitch - this.camState.pitch) * 0.08;
        this.camState.dist += (this.camState.targetDist - this.camState.dist) * 0.08;
        this.camState.lookY += (this.camState.targetLookY - this.camState.lookY) * 0.08;

        const r = this.camState.dist;
        const cx = Math.sin(this.camState.yaw) * Math.cos(this.camState.pitch) * r;
        const cy = Math.sin(this.camState.pitch) * r + this.camState.lookY;
        const cz = Math.cos(this.camState.yaw) * Math.cos(this.camState.pitch) * r - 0.6;
        this.camera.position.set(cx, cy, cz);
        this.camera.lookAt(0, this.camState.lookY, -1.1);

        // Animate Minecraft block pick-up and dock placement arcs
        for (let i = 0; i < this.diceObjs.length; i++) {
          const d = this.diceObjs[i];
          if (d.animT < 1) {
            d.animT = Math.min(1, d.animT + 0.048);
            const ease = 1 - Math.pow(1 - d.animT, 3);
            d.mesh.position.lerpVectors(d.fromPos, d.toPos, ease);
            // High tactile Minecraft pickup arc in Y
            d.mesh.position.y += Math.sin(d.animT * Math.PI) * 1.15;
            d.mesh.rotation.y = Math.sin(d.animT * Math.PI) * 0.9;
            d.mesh.rotation.x = Math.sin(d.animT * Math.PI) * 0.25;
          } else {
            const hoverLift = i === this.hoveredIdx ? 0.1 + Math.sin(t * 5) * 0.03 : 0;
            const dockSpin = d.inDock ? Math.sin(t * 1.2) * 0.08 : 0;
            d.mesh.position.y += ((d.inDock ? this.dockSlotPos.y : d.homePos.y) + hoverLift - d.mesh.position.y) * 0.18;
            d.mesh.rotation.y += (dockSpin - d.mesh.rotation.y) * 0.12;
            d.mesh.rotation.x *= 0.85;
          }
        }

        // Hover wireframe block outline
        if (this.hoverWire) {
          if (this.hoveredIdx >= 0 && this.diceObjs[this.hoveredIdx]) {
            const m = this.diceObjs[this.hoveredIdx].mesh;
            this.hoverWire.visible = true;
            this.hoverWire.position.copy(m.position);
            this.hoverWire.rotation.copy(m.rotation);
          } else {
            this.hoverWire.visible = false;
          }
        }

        // Pulse ring on dock drop
        if (this.pulseMat && this.pulseMat.opacity > 0.01) {
          this.pulseMat.opacity *= 0.91;
          const s = 1 + (1 - this.pulseMat.opacity) * 1.65;
          this.pulseRing.scale.set(s, s, 1);
        }

        this.renderer.render(this.scene, this.camera);
      } else if (this.mode === '2d') {
        const ctx = this.canvas.getContext('2d');
        if (!ctx) return;
        const rect = this.viewport.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.canvas.width = Math.max(300, rect.width) * dpr;
        this.canvas.height = Math.max(340, rect.height) * dpr;
        ctx.drawImage(this.ledRenderer.canvas, 0, 0, this.canvas.width, this.canvas.height);
      }
    }

    _startLoop() {
      const tick = now => {
        if (!this.isVisible) {
          this.rafId = null;
          return;
        }
        this._render(now);
        if (!this.reducedMotion) {
          this.rafId = requestAnimationFrame(tick);
        } else {
          this.rafId = null;
        }
      };
      this.rafId = requestAnimationFrame(tick);
    }

    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this.io) this.io.disconnect();
      window.removeEventListener('resize', this._onResize);
      if (this.canvas) {
        this.canvas.removeEventListener('pointerdown', this._onPointerDown);
        this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
        this.canvas.removeEventListener('click', this._onFallbackClick);
      }
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onPointerUp);
      if (this.renderer) {
        this.renderer.dispose();
      }
    }
  }

  global.PortfolioEffects = global.PortfolioEffects || {};
  global.PortfolioEffects.ThreeDProjectRoom = ThreeDProjectRoom;
})(window);
