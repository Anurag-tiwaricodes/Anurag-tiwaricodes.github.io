/**
 * Main Portfolio Application Bootstrapper
 * Coordinates theme persistence, navigation state, scroll progress, Case Study modal,
 * OSS PR filtering, and mounts the 6 signature interactive effects cleanly.
 */
(function () {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EMAIL = 'anurag18.05tiwari@gmail.com';
  const FX = window.PortfolioEffects || {};

  /* ---------- THEME ---------- */
  const root = document.documentElement;
  const themeToggle = document.getElementById('themeToggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try {
        localStorage.setItem('anurag-portfolio-theme', next);
      } catch (e) {}
    });
  }

  /* ---------- NAV + SCROLL ---------- */
  const header = document.getElementById('nav');
  const navLinks = document.getElementById('navLinks');
  const menuBtn = document.getElementById('menuBtn');
  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => navLinks.classList.toggle('open'));
    navLinks.querySelectorAll('a').forEach(a => a.addEventListener('click', () => navLinks.classList.remove('open')));
  }

  const progress = document.getElementById('progress');
  const toTop = document.getElementById('toTop');
  window.addEventListener(
    'scroll',
    () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      if (progress) progress.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + '%';
      if (header) header.classList.toggle('scrolled', h.scrollTop > 24);
      if (toTop) toTop.classList.toggle('show', h.scrollTop > 520);
    },
    { passive: true }
  );

  if (toTop) {
    toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }));
  }

  if (navLinks && 'IntersectionObserver' in window) {
    const secIO = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            navLinks.querySelectorAll('a').forEach(a => {
              a.classList.toggle('active', a.getAttribute('href') === '#' + entry.target.id);
            });
          }
        });
      },
      { rootMargin: '-40% 0px -55% 0px' }
    );
    document.querySelectorAll('main section[id]').forEach(s => secIO.observe(s));
  }

  /* ---------- REVEAL ON SCROLL ---------- */
  function initRevealObserver() {
    if ('IntersectionObserver' in window) {
      const revIO = new IntersectionObserver(
        entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('in');
              revIO.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08 }
      );
      document.querySelectorAll('.reveal').forEach(el => revIO.observe(el));
    } else {
      document.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
    }
  }

  /* ---------- COUNTERS ---------- */
  function runCount(el) {
    const target = Number(el.dataset.count);
    const suf = el.dataset.suffix || '';
    if (reduced) {
      el.textContent = target + suf;
      return;
    }
    const start = performance.now();
    const dur = 1200;
    (function frame(now) {
      const p = Math.min((now - start) / dur, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))) + suf;
      if (p < 1) requestAnimationFrame(frame);
    })(start);
  }

  if ('IntersectionObserver' in window) {
    const cntIO = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            runCount(entry.target);
            cntIO.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.45 }
    );
    document.querySelectorAll('[data-count]').forEach(el => cntIO.observe(el));
  } else {
    document.querySelectorAll('[data-count]').forEach(runCount);
  }

  /* ---------- TYPING EFFECT (Frontend Developer Focus) ---------- */
  const roles = [
    'Frontend Developer',
    'Open-Source Contributor (15+ PRs)',
    'Protothon Winner — Team Byteforce',
    "B.Tech CSE (AI & ML) '30",
  ];
  const typedEl = document.getElementById('typed');
  if (typedEl) {
    if (reduced) {
      typedEl.textContent = roles[0];
    } else {
      let ri = 0;
      let ci = roles[0].length;
      let del = true;
      setTimeout(function type() {
        const w = roles[ri];
        typedEl.textContent = w.slice(0, ci);
        if (!del && ci < w.length) {
          ci++;
          setTimeout(type, 65);
        } else if (!del && ci === w.length) {
          del = true;
          setTimeout(type, 1800);
        } else if (del && ci > 0) {
          ci--;
          setTimeout(type, 32);
        } else {
          del = false;
          ri = (ri + 1) % roles.length;
          setTimeout(type, 320);
        }
      }, 1500);
    }
  }

  /* ---------- TERMINAL ANIMATION ---------- */
  function playTerminal() {
    const lines = document.querySelectorAll('.t-line');
    if (reduced) {
      lines.forEach(l => l.classList.add('show'));
      return;
    }
    lines.forEach(l => l.classList.remove('show'));
    lines.forEach((l, i) => setTimeout(() => l.classList.add('show'), 180 + i * 240));
  }
  playTerminal();
  const replayTerm = document.getElementById('replayTerm');
  if (replayTerm) replayTerm.addEventListener('click', playTerminal);

  /* ---------- TICKER ---------- */
  const ticker = document.getElementById('ticker');
  if (ticker) ticker.innerHTML += ticker.innerHTML;

  /* ---------- PROJECTS DATA + CASE STUDY MODAL ---------- */
  const projects = [
    {
      id: 'loglens',
      num: '01',
      color: '#38bdf8',
      shortTag: 'LOGLENS',
      badge: '1st Place — Protothon',
      image: 'assets/cards/loglens.svg',
      title: 'LogLens',
      short: 'Turns 10,000+ raw log lines into ranked, explained incidents with interactive Vega-Lite timelines.',
      summary:
        'Turns a <strong>10,000+ line raw log</strong> into ranked, explained incidents with likely-trigger flags. Led Team Byteforce to 1st place and built the UI/UX.',
      role: 'Team Lead & UI/UX — Team Byteforce',
      problem:
        'Raw server logs grow to thousands of lines during failures, making root-cause triage slow and noisy for responders.',
      solution:
        'Designed a clean light-mode UI/UX and interactive Vega-Lite visual timelines connected to the team’s FastAPI + Drain clustering pipeline.',
      highlights: [
        'Won 1st place at Protothon Hackathon (2026) leading Team Byteforce.',
        'Shipped 4 UI/UX upgrades: light mode, custom logo, footer, and Team Byteforce branding.',
        'Visualizes 10,000+ clustered log entries into ranked incidents and trigger cues.',
      ],
      stack: ['HTML5', 'CSS3', 'JavaScript', 'Vega-Lite', 'UI/UX', 'Vercel'],
      live: 'https://loglens-byteforce.vercel.app',
      github: 'https://github.com/Anurag-tiwaricodes/LogLens_Protothon',
    },
    {
      id: 'oncall',
      num: '02',
      color: '#10b981',
      shortTag: 'ONCALL',
      badge: 'AI Agent · Live',
      image: 'assets/cards/oncall-memory.svg',
      title: 'OnCall Memory',
      short: 'React 19 + Tailwind CSS incident-response frontend surfacing proven fixes from past outages.',
      summary:
        'An AI incident-response web app that <strong>remembers past production outages</strong> via Hindsight memory and suggests fixes using Groq LLM workflows.',
      role: 'Frontend & AI-Assisted Implementation',
      problem:
        'During live alerts, engineers spend precious minutes digging through old outage notes instead of seeing relevant past resolutions immediately.',
      solution:
        'Built 7 interactive React 19 + Tailwind CSS UI views (timeline, compare, knowledge, memory panels) deployed live on Vercel via AI-assisted workflows.',
      highlights: [
        'Built 7 modular React 19 + Tailwind CSS UI components in Vite.',
        'Surfaces past outage resolutions via Hindsight memory and Groq LLM workflows.',
        'Deployed live on Vercel (2-part client/server repo).',
      ],
      stack: ['React 19', 'Tailwind CSS', 'Vite', 'AI Workflows', 'Groq API', 'Vercel'],
      live: 'https://oncall-memory.vercel.app',
      github: 'https://github.com/Anurag-tiwaricodes/oncall-memory',
    },
    {
      id: 'axiom',
      num: '03',
      color: '#f59e0b',
      shortTag: 'AXIOM',
      badge: 'AI × 3D Physics',
      image: 'assets/cards/axiom-engine.svg',
      title: 'Axiom Engine',
      short: 'Verifies handwritten physics derivations step by step with Socratic hints & 2-way Three.js 3D scenes.',
      summary:
        'Co-built with Priya Kumari: verifies <strong>handwritten physics derivations step by step</strong>, offers hints on errors, and links equations to <strong>live 3D simulations</strong>.',
      role: 'Co-developer (with Priya Kumari)',
      problem:
        'Students rarely get step-by-step feedback on handwritten physics derivations or see how changing an equation impacts real 3D motion.',
      solution:
        'Co-developed a Next.js 14 + Tailwind CSS workspace rendering KaTeX math, Gemini API hints, and 4 interactive 3D Three.js presets.',
      highlights: [
        'Step-by-step derivation checking with targeted hints across 4 physics presets.',
        'KaTeX math rendering synchronized with 2-way Three.js 3D visual simulations.',
        'Built with Next.js 14, Tailwind CSS, Zustand, and Gemini API.',
      ],
      stack: ['Next.js 14', 'Tailwind CSS', 'Three.js', 'KaTeX', 'Gemini API'],
      live: '',
      github: 'https://github.com/Anurag-tiwaricodes/axiom-engine',
    },
    {
      id: 'oss-flagship',
      num: '04',
      color: '#818cf8',
      shortTag: 'OSS PRs',
      badge: 'Flagship OSS',
      image: 'assets/cards/oss-flagship.svg',
      title: 'checkstyle & mitmproxy',
      short: 'Merged upstream fixes (#23537 & #8694) in Java static analysis and HTTPS debugging proxy tools.',
      summary:
        'Contributed upstream pull requests merged into <strong>checkstyle</strong> (#23537) and <strong>mitmproxy</strong> (#8694), passing maintainer code reviews.',
      role: 'Open-Source Contributor',
      problem:
        'Large open-source developer tools rely on crisp regression test hygiene and bug-free UI menu paths across platforms.',
      solution:
        'Fixed multiline string concatenations in checkstyle regression test infrastructure and relative flow-dump URLs in mitmweb FileMenu.',
      highlights: [
        'Merged PR #23537 in checkstyle/checkstyle (Issue #21417).',
        'Merged PR #8694 in mitmproxy/mitmproxy (mitmweb FileMenu fix).',
        'Part of 15 merged PRs across 11 repositories.',
      ],
      stack: ['Git', 'GitHub', 'PR Reviews', 'checkstyle', 'mitmproxy'],
      live: '',
      github: 'https://github.com/Anurag-tiwaricodes',
    },
    {
      id: 'oss-security',
      num: '05',
      color: '#ec4899',
      shortTag: 'SECURITY',
      badge: 'WoCS Level-2 × 4',
      image: 'assets/cards/oss-security.svg',
      title: 'Security & Reliability PRs',
      short: 'OAuth verified-email hardening, CSV-injection guards, UTC export alignment & webhook idempotency.',
      summary:
        'Earned <strong>4 Level-2 recognitions</strong> in Winter of Code Science for reviewed multi-task contributions across LeadOrbit, DineOS, Smart-Link-Intelligence, and gitcompare.',
      role: 'Open-Source Contributor (WoCS)',
      problem:
        'Web apps often ship subtle edge-case risks in OAuth callbacks, CSV formula exports, webhook ordering, and scheduler date inputs.',
      solution:
        'Shipped verified-email OAuth guards (#905), CSV formula protection (#66), UTC export bucketing (#149), Razorpay webhook tests (#66), and 5 router fixes (#1896–#1935).',
      highlights: [
        '4 Level-2 badges across LeadOrbit, DineOS, Smart-Link-Intelligence, and gitcompare.',
        '5 router validation & rollback safety PRs merged in AI-dev-assistant.',
        '5 contributor onboarding fixes merged in astra-i (#2).',
      ],
      stack: ['OAuth Security', 'CSV Guards', 'Unit Tests', 'GitHub Workflows'],
      live: '',
      github: 'https://github.com/Anurag-tiwaricodes',
    },
  ];

  const dialog = document.getElementById('projectDialog');
  const dialogTitle = document.getElementById('dialogTitle');
  const dialogBody = document.getElementById('dialogBody');

  function openProjectModal(p) {
    if (!dialog || !p) return;
    dialogTitle.textContent = p.title;
    dialogBody.innerHTML = `
      <p><strong>Role:</strong> ${p.role}</p>
      <h3>The Problem</h3>
      <p>${p.problem}</p>
      <h3>The Solution</h3>
      <p>${p.solution}</p>
      <h3>Key Highlights</h3>
      <ul>${p.highlights.map(h => `<li>${h}</li>`).join('')}</ul>
      <h3>Technology Stack</h3>
      <div class="chips" style="margin-top:8px">${p.stack.map(s => `<span class="chip">${s}</span>`).join('')}</div>
      <div class="dialog-links">
        ${p.live ? `<a class="btn primary small" href="${p.live}" target="_blank" rel="noopener">Open Live Demo ↗</a>` : ''}
        <a class="btn ghost small" href="${p.github}" target="_blank" rel="noopener">View Source on GitHub ↗</a>
      </div>
    `;
    dialog.showModal();
  }

  const closeDialogBtn = document.getElementById('closeDialog');
  if (closeDialogBtn && dialog) {
    closeDialogBtn.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => {
      if (e.target === dialog) dialog.close();
    });
  }

  /* ---------- COLLABORATE MODAL ---------- */
  const collabDialog = document.getElementById('collabDialog');
  const closeCollabBtn = document.getElementById('closeCollab');
  const collabCopyBtn = document.getElementById('collabCopyEmailBtn');
  const collabForm = document.getElementById('collabForm');

  function openCollabModal() {
    if (collabDialog) {
      collabDialog.showModal();
    } else {
      const contactEl = document.getElementById('contact');
      if (contactEl) contactEl.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      copyEmail();
    }
  }

  if (closeCollabBtn && collabDialog) {
    closeCollabBtn.addEventListener('click', () => collabDialog.close());
    collabDialog.addEventListener('click', e => {
      if (e.target === collabDialog) collabDialog.close();
    });
  }

  if (collabCopyBtn) {
    collabCopyBtn.addEventListener('click', async () => {
      await copyEmail();
      collabCopyBtn.textContent = 'Copied ✓';
      setTimeout(() => {
        collabCopyBtn.textContent = `Copy ${EMAIL}`;
      }, 2200);
    });
  }

  if (collabForm) {
    collabForm.addEventListener('submit', async e => {
      e.preventDefault();
      const sender = (document.getElementById('collabSender') || {}).value || '';
      const msg = (document.getElementById('collabMessage') || {}).value || '';
      const bodyText = `Hi Anurag,\n\n${msg}\n\n— ${sender}`;
      try {
        await navigator.clipboard.writeText(bodyText);
        toast('Message copied to clipboard! Opening email...');
      } catch {
        toast('Opening email composer...');
      }
      const subject = encodeURIComponent(`Collaboration inquiry from ${sender || 'Portfolio Visitor'}`);
      const body = encodeURIComponent(bodyText);
      window.location.href = `mailto:${EMAIL}?subject=${subject}&body=${body}`;
    });
  }

  /* ---------- QUICK ACCESS ACCESSIBILITY PROJECT LIST (3 + 4TH GITHUB CARD) ---------- */
  const quickProjectsEl = document.getElementById('quickProjects');
  if (quickProjectsEl) {
    const projectCardsHtml = projects
      .slice(0, 3)
      .map(
        p => `
        <article class="proj reveal">
          <div class="proj-head">
            <span class="proj-num">${p.num}</span>
            <div class="ptags"><span class="ptag">${p.badge}</span></div>
          </div>
          <h3>${p.title}</h3>
          <p>${p.summary}</p>
          <div class="chips">${p.stack.map(t => `<span class="chip">${t}</span>`).join('')}</div>
          <div class="proj-actions">
            <button class="btn primary small" type="button" data-project="${p.id}">Case Study</button>
            ${p.live ? `<a class="plink" href="${p.live}" target="_blank" rel="noopener">Live ↗</a>` : ''}
            <a class="plink" href="${p.github}" target="_blank" rel="noopener">GitHub ↗</a>
          </div>
        </article>
      `
      )
      .join('');

    const moreGithubCardHtml = `
      <a class="proj proj-more reveal" href="https://github.com/Anurag-tiwaricodes" target="_blank" rel="noopener" aria-label="Click here for more projects on GitHub">
        <div class="proj-head">
          <span class="proj-num">04</span>
          <div class="ptags"><span class="ptag ptag-accent">GitHub · All Repos</span></div>
        </div>
        <h3>Click here for more</h3>
        <p>Explore additional web apps, hackathon builds, experiments, and <strong>15+ merged open-source PRs</strong> on my GitHub profile.</p>
        <div class="chips">
          <span class="chip">github.com/Anurag-tiwaricodes</span>
          <span class="chip">All Repositories</span>
          <span class="chip">Open Source</span>
        </div>
        <div class="proj-actions">
          <span class="btn primary small">Open GitHub Profile ↗</span>
        </div>
      </a>
    `;

    quickProjectsEl.innerHTML = projectCardsHtml + moreGithubCardHtml;
  }

  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-project]');
    if (!btn) return;
    const p = projects.find(item => item.id === btn.dataset.project);
    openProjectModal(p);
  });

  /* ---------- MOUNT INTERACTIVE EFFECTS ---------- */
  let portraitFx = null;
  if (FX.ParticlePortrait) {
    portraitFx = new FX.ParticlePortrait('#particlePortraitMount', {
      imageSrc: 'profile.jpg',
    });
  }

  if (FX.VenomCursor) {
    new FX.VenomCursor({
      heroSelector: '#top',
      nameSelector: '#heroName',
    });
  }

  const heroNameEl = document.getElementById('heroName');
  if (heroNameEl && portraitFx) {
    heroNameEl.addEventListener('click', () => portraitFx.triggerBurst(0, 0));
  }

  if (FX.VenomButton) {
    new FX.VenomButton('#heroVenomMount', {
      label: "let's collaborate",
      onClick: () => openCollabModal(),
    });
    new FX.VenomButton('#contactVenomMount', {
      label: "let's collaborate",
      onClick: () => openCollabModal(),
    });
  }

  if (FX.LiquidDistortion) {
    new FX.LiquidDistortion('#liquidTransitionMount', {
      imageSrc: 'profile.jpg',
    });
  }

  if (FX.ThreeDProjectRoom) {
    new FX.ThreeDProjectRoom('#threeDRoomMount', {
      projects,
      onInspect: item => openProjectModal(item),
    });
  }

  /* ---------- MEMORIES DURING WORK + LIGHTBOX ---------- */
  const workMemories = [
    { type: 'image', src: 'assets/memories/memory-03.jpg', tag: 'Team Build', title: 'Reviewing Builds on MacBook', caption: 'Collaborating on architecture and UI flows together between sprints.' },
    { type: 'image', src: 'assets/memories/memory-09.jpg', tag: 'Campus Hackathon', title: 'Outdoor Pitch Prep', caption: 'Campus squad running through demos and product talking points outdoors.' },
    { type: 'image', src: 'assets/memories/memory-12.jpg', tag: 'Hackathon Arena', title: 'Live Auditorium Sprint', caption: 'Team side by side pushing production commits during the hackathon round.' },
    { type: 'video', src: 'assets/memories/clip-01.mp4', tag: 'Behind The Scenes', title: 'Studio Featurette', caption: 'Behind-the-scenes camera clip recorded during campus tech discussions.' },
    { type: 'image', src: 'assets/memories/memory-08.jpg', tag: 'Late Night', title: 'After-Hours Coding Room', caption: 'Late-night hackathon energy with the full crew building on laptops.' },
    { type: 'image', src: 'assets/memories/memory-06.jpg', tag: 'Cohort', title: 'Team Cohort Snapshot', caption: 'With teammates and builders from the Bosscoder School of Technology cohort.' },
    { type: 'image', src: 'assets/memories/memory-04.jpg', tag: 'Squad', title: 'Lecture Hall Lineup', caption: 'Post-session team lineup right before demo presentations.' },
    { type: 'image', src: 'assets/memories/memory-11.jpg', tag: 'Focus Mode', title: 'Deep Work Session', caption: 'Heads-down frontend iteration and debugging before submission lock.' },
    { type: 'image', src: 'assets/memories/memory-10.jpg', tag: 'Midnight Debug', title: 'Late-Night Shipping Trio', caption: 'Wrapping final fixes with teammates late at night.' },
    { type: 'image', src: 'assets/memories/memory-07.jpg', tag: 'Milestone', title: 'Mentor Swag Moment', caption: 'Collecting Bosscoder kit gear after team sessions on campus.' },
    { type: 'image', src: 'assets/memories/memory-05.jpg', tag: 'Campus', title: 'On-Campus Workday', caption: 'Everyday builder mode repping Bosscoder School of Technology.' },
    { type: 'image', src: 'assets/memories/memory-01.jpg', tag: 'Festive Day', title: 'Festival Between Sprints', caption: 'Taking a quick breather away from the terminal on festive day.' },
    { type: 'image', src: 'assets/memories/memory-13.jpg', tag: 'Hackathon Desk', title: 'Judges Walkthrough Desk', caption: 'Locked in at the demo station ready to present our build.' },
    { type: 'image', src: 'assets/memories/memory-14.jpg', tag: 'Off-Clock', title: 'Post-Sprint Snapshots', caption: 'Quick snapshots after wrapping a long weekend sprint.' },
    { type: 'image', src: 'assets/memories/memory-02.jpg', tag: 'Check-In', title: 'Studio Mirror Check', caption: 'Quick checkpoint before heading out to the tech lab.' },
  ];

  const memoryDialog = document.getElementById('memoryDialog');
  const memoryTitle = document.getElementById('memoryDialogTitle');
  const memoryMediaBox = document.getElementById('memoryMediaBox');
  const memoryTag = document.getElementById('memoryTag');
  const memoryCaption = document.getElementById('memoryCaption');
  const memoryCounter = document.getElementById('memoryCounter');
  const memoryPrevBtn = document.getElementById('memoryPrevBtn');
  const memoryNextBtn = document.getElementById('memoryNextBtn');
  const closeMemoryBtn = document.getElementById('closeMemoryDialog');
  let activeMemoryIdx = 0;

  function renderMemoryModal(idx) {
    if (!memoryDialog || !workMemories.length) return;
    activeMemoryIdx = (idx + workMemories.length) % workMemories.length;
    const m = workMemories[activeMemoryIdx];
    memoryTitle.textContent = m.title;
    memoryTag.textContent = m.tag;
    memoryCaption.textContent = m.caption;
    memoryCounter.textContent = `${activeMemoryIdx + 1} / ${workMemories.length}`;
    memoryMediaBox.innerHTML =
      m.type === 'video'
        ? `<video class="memory-lightbox-media" src="${m.src}" controls autoplay loop playsinline></video>`
        : `<img class="memory-lightbox-media" src="${m.src}" alt="${m.title}" />`;
  }

  function openMemoryModal(idx) {
    if (!memoryDialog) return;
    renderMemoryModal(idx);
    memoryDialog.showModal();
  }

  function closeMemoryModal() {
    if (!memoryDialog) return;
    const vid = memoryMediaBox && memoryMediaBox.querySelector('video');
    if (vid) vid.pause();
    memoryDialog.close();
  }

  if (closeMemoryBtn && memoryDialog) {
    closeMemoryBtn.addEventListener('click', closeMemoryModal);
    memoryDialog.addEventListener('click', e => {
      if (e.target === memoryDialog) closeMemoryModal();
    });
    memoryDialog.addEventListener('close', () => {
      const vid = memoryMediaBox && memoryMediaBox.querySelector('video');
      if (vid) vid.pause();
    });
  }
  if (memoryPrevBtn) memoryPrevBtn.addEventListener('click', () => renderMemoryModal(activeMemoryIdx - 1));
  if (memoryNextBtn) memoryNextBtn.addEventListener('click', () => renderMemoryModal(activeMemoryIdx + 1));

  if (FX.SpiralGallery) {
    new FX.SpiralGallery('#spiralGalleryMount', {
      items: workMemories,
      onSelect: (_item, idx) => openMemoryModal(idx),
    });
  }

  if (FX.ImageAccordion) {
    new FX.ImageAccordion('#imageAccordionMount', {
      cards: [
        {
          image: 'assets/cards/loglens.svg',
          tag: '1st Place · Protothon',
          kicker: 'Team Lead & UI/UX',
          title: 'LogLens',
          subtitle: 'Interactive Vega-Lite incident explorer converting 10,000+ raw log lines into clear ranked triggers.',
          stack: 'HTML5 · CSS3 · JS · Vega-Lite',
          href: 'https://loglens-byteforce.vercel.app',
        },
        {
          image: 'assets/cards/oncall-memory.svg',
          tag: 'Live · Vercel',
          kicker: 'React 19 Frontend',
          title: 'OnCall Memory',
          subtitle: '7 modular UI views connecting incoming production alerts to historical fixes via Hindsight & Groq.',
          stack: 'React 19 · Tailwind CSS · Vite',
          href: 'https://oncall-memory.vercel.app',
        },
        {
          image: 'assets/cards/axiom-engine.svg',
          tag: '3D Physics × AI',
          kicker: 'Co-built w/ Priya Kumari',
          title: 'Axiom Engine',
          subtitle: 'Verifies handwritten physics derivations step by step with Gemini hints and 2-way Three.js 3D sims.',
          stack: 'Next.js 14 · Three.js · KaTeX',
          href: 'https://github.com/Anurag-tiwaricodes/axiom-engine',
        },
        {
          image: 'assets/cards/oss-flagship.svg',
          tag: '15+ PRs Merged',
          kicker: 'Flagship Open Source',
          title: 'checkstyle & mitmproxy',
          subtitle: 'Upstream bug fixes merged into Java static analysis (#23537) and interactive HTTPS debugging (#8694).',
          stack: 'Git · GitHub · Code Review',
          href: 'https://github.com/Anurag-tiwaricodes',
        },
        {
          image: 'assets/cards/team-astra.svg',
          tag: 'IIIT Kottayam · 2026',
          kicker: 'Team Leader · Team ASTRA',
          title: 'Techashy 2.0 & WoCS',
          subtitle: 'Led Team ASTRA on ASTRA-I video analytics alongside 4 Level-2 recognitions in Winter of Code Science.',
          stack: 'Leadership · UI/UX · OSS',
          href: 'https://github.com/Anurag-tiwaricodes/astra-i',
        },
      ],
    });
  }

  if (FX.AsciiAnimation) {
    new FX.AsciiAnimation('#asciiMount', {
      videoSrc: '',
      label: 'studio-feed.txt',
    });
  }

  if (FX.DeveloperIdCard) {
    new FX.DeveloperIdCard('#idCardMount', {
      photoSrc: 'profile.jpg',
      email: EMAIL,
      resumeHref: 'resume.pdf',
      onCopyEmail: () => copyEmail(),
    });
  }

  initRevealObserver();

  /* ---------- OSS PR FILTER ---------- */
  const filterButtons = document.querySelectorAll('.filter-btn');
  const prItems = document.querySelectorAll('#prList .pr');
  const prCountNote = document.getElementById('prCountNote');

  filterButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.filter;
      filterButtons.forEach(b => b.classList.toggle('active', b === btn));
      let visible = 0;
      prItems.forEach(item => {
        const cats = (item.dataset.cat || '').split(' ');
        const match = filter === 'all' || cats.includes(filter);
        item.hidden = !match;
        if (match) visible++;
      });
      if (prCountNote) {
        prCountNote.textContent =
          filter === 'all'
            ? '+ 6 more merged PRs (15 total across 11 repositories)'
            : `Showing ${visible} highlighted PRs in "${btn.textContent}" · 15 merged total`;
      }
    });
  });

  /* ---------- COPY EMAIL + TOAST ---------- */
  function toast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => t.classList.remove('show'), 2800);
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(EMAIL);
      toast('Copied ' + EMAIL);
    } catch (err) {
      toast('Email: ' + EMAIL);
    }
  }

  const heroCopyBtn = document.getElementById('heroCopyEmail');
  const contactCopyBtn = document.getElementById('contactCopyEmail');
  if (heroCopyBtn) heroCopyBtn.addEventListener('click', copyEmail);
  if (contactCopyBtn) contactCopyBtn.addEventListener('click', copyEmail);

  /* ---------- CURSOR GLOW ---------- */
  const glow = document.getElementById('glow');
  if (glow && window.matchMedia('(pointer: fine)').matches && !reduced) {
    window.addEventListener(
      'mousemove',
      e => {
        glow.style.transform = `translate(${e.clientX - 240}px, ${e.clientY - 240}px)`;
      },
      { passive: true }
    );
  } else if (glow) {
    glow.style.display = 'none';
  }

  /* ---------- KONAMI CODE EASTER EGG ---------- */
  const seq = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let kIdx = 0;
  window.addEventListener('keydown', e => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    kIdx = k === seq[kIdx] ? kIdx + 1 : k === seq[0] ? 1 : 0;
    if (kIdx === seq.length) {
      kIdx = 0;
      party();
      toast('Konami unlocked — thanks for exploring!');
    }
  });

  function party() {
    const c = document.getElementById('confetti');
    if (!c) return;
    const ctx = c.getContext('2d');
    c.width = window.innerWidth;
    c.height = window.innerHeight;
    c.style.display = 'block';
    const colors = ['#6366f1', '#8b5cf6', '#38bdf8', '#34d399', '#fbbf24'];
    const particles = Array.from({ length: 140 }, () => ({
      x: Math.random() * c.width,
      y: -20 - Math.random() * c.height * 0.45,
      vx: (Math.random() - 0.5) * 3.2,
      vy: 2.2 + Math.random() * 4,
      s: 6 + Math.random() * 6,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.2,
      col: colors[(Math.random() * colors.length) | 0],
    }));
    let t = 0;
    (function loop() {
      t++;
      ctx.clearRect(0, 0, c.width, c.height);
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.05;
        p.r += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.col;
        ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6);
        ctx.restore();
      });
      if (t < 240) requestAnimationFrame(loop);
      else {
        ctx.clearRect(0, 0, c.width, c.height);
        c.style.display = 'none';
      }
    })();
  }

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();
})();
