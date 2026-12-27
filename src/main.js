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

  // Keep clean root URL without persistent #section hashes on internal scrolling
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const rawHref = link.getAttribute('href');
    if (!rawHref || rawHref.length < 2) return;
    const targetEl = document.querySelector(rawHref);
    if (!targetEl) return;
    e.preventDefault();
    if (navLinks) navLinks.classList.remove('open');
    targetEl.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  });
  if (window.location.hash) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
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
      image: 'assets/snapshots/loglens.jpg',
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
      image: 'assets/snapshots/oncall-memory.jpg',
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
      image: 'assets/snapshots/axiom-engine.jpg',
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
      image: 'assets/snapshots/mitmproxy-pr.jpg',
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
      image: 'assets/snapshots/checkstyle-pr.jpg',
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
  // Intro-only initial-load cinematic sequence (Clouds ANURAG -> WHY ME? -> City -> COME IN.)
  if (FX.CinematicIntro) {
    new FX.CinematicIntro(document.getElementById('cinematicIntroMount'));
  }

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
          image: 'assets/snapshots/loglens.jpg',
          tag: '1st Place · Protothon',
          kicker: 'Team Lead & UI/UX',
          title: 'LogLens',
          subtitle: 'Live deployed Vega-Lite incident explorer converting 10,000+ raw log lines into clear ranked triggers.',
          stack: 'HTML5 · CSS3 · JS · Vega-Lite',
          href: 'https://loglens-byteforce.vercel.app',
        },
        {
          image: 'assets/snapshots/oncall-memory.jpg',
          tag: 'Live · Vercel',
          kicker: 'React 19 Frontend',
          title: 'OnCall Memory',
          subtitle: '7 modular UI views connecting incoming production alerts to historical fixes via Hindsight & Groq.',
          stack: 'React 19 · Tailwind CSS · Vite',
          href: 'https://oncall-memory.vercel.app',
        },
        {
          image: 'assets/snapshots/axiom-engine.jpg',
          tag: '3D Physics × AI',
          kicker: 'Co-built w/ Priya Kumari',
          title: 'Axiom Engine',
          subtitle: 'Verifies handwritten physics derivations step by step with Gemini hints and 2-way Three.js 3D sims.',
          stack: 'Next.js 14 · Three.js · KaTeX',
          href: 'https://github.com/Anurag-tiwaricodes/axiom-engine',
        },
        {
          image: 'assets/snapshots/mitmproxy-pr.jpg',
          tag: 'PR #8694 · Merged',
          kicker: 'mitmproxy/mitmproxy',
          title: 'mitmproxy Open Source',
          subtitle: 'Fixed relative flow-dump URLs in mitmweb FileMenu when served under a subpath, complete with unit tests.',
          stack: 'Git · TypeScript · Unit Tests',
          href: 'https://github.com/mitmproxy/mitmproxy/pull/8694',
        },
        {
          image: 'assets/snapshots/checkstyle-pr.jpg',
          tag: 'PR #23537 · Merged',
          kicker: 'checkstyle/checkstyle',
          title: 'checkstyle Open Source',
          subtitle: 'Converted multiline XPath regression queries to Java text blocks (#21417), verified with spotless & tests.',
          stack: 'Git · Java · Regression Suite',
          href: 'https://github.com/checkstyle/checkstyle/pull/23537',
        },
      ],
    });
  }

  /* ---------- INTERACTIVE SKILLS BREAKDOWN MODAL ---------- */
  const skillCatalog = {
    html5: { title: 'HTML5', level: 'Core Strength', summary: 'Semantic, accessible markup, ARIA landmarks, native <dialog> modals, and SEO-clean structure.', usedIn: ['This Portfolio (anurag.dev)', 'LogLens Protothon UI', 'Web_dev Experiments'] },
    css3: { title: 'CSS3', level: 'Core Strength', summary: 'Responsive Flexbox/Grid layouts, custom properties, light/dark theming, smooth transitions, and overflow control.', usedIn: ['LogLens UI/UX Upgrade PR (light mode, footer, custom logo)', 'This Portfolio (design system & animations)'] },
    javascript: { title: 'JavaScript (ES6+)', level: 'Core Strength', summary: 'Interactive DOM logic, async API fetches, modular component scripts, WebGL orchestration, and client filtering.', usedIn: ['LogLens frontend & chart controls', 'This Portfolio (interactive widgets & filter)', 'gitcompare & Smart-Link-Intelligence OSS PRs'] },
    responsive: { title: 'Responsive Design', level: 'Core Strength', summary: 'Fluid clamp typography, mobile breakpoints, adaptive grids, and touch-friendly canvases across phones and desktops.', usedIn: ['This Portfolio', 'LogLens Protothon'] },
    uiux: { title: 'UI/UX Design', level: 'Core Strength', summary: 'Information hierarchy, hackathon branding, visual clarity, and intuitive user flows.', usedIn: ['LogLens (Won 1st Place at Bosscoder Protothon)', 'OnCall Memory dashboard flow'] },
    dom: { title: 'DOM Manipulation', level: 'Core Strength', summary: 'Efficient event delegation, accessible dialogs, dynamic filtering, and smooth zero-hash navigation.', usedIn: ['This Portfolio', 'mitmweb FileMenu & Smart-Link-Intelligence PRs'] },
    react: { title: 'React (v18/v19)', level: 'Project Experience', summary: 'Built modular multi-view UI screens and state-driven dashboard layouts in team projects (supported by AI coding workflows).', usedIn: ['OnCall Memory (7 modular React views on Vercel)'] },
    nextjs: { title: 'Next.js 14', level: 'Project Experience', summary: 'Worked inside App Router UI structure for an interactive STEM derivation & simulation interface.', usedIn: ['Axiom Engine (co-built with Priya Kumari)'] },
    tailwind: { title: 'Tailwind CSS', level: 'Project Experience', summary: 'Rapid utility styling across cards, responsive drawers, and dark/light UI surfaces.', usedIn: ['OnCall Memory', 'Axiom Engine'] },
    vite: { title: 'Vite', level: 'Project Experience', summary: 'Fast local dev server & production bundling for React SPA deployment on Vercel.', usedIn: ['OnCall Memory'] },
    vegalite: { title: 'Vega-Lite', level: 'Project Experience', summary: 'Interactive timeline/spike visualizations turning 10,000+ raw log entries into visual incident clusters.', usedIn: ['LogLens (Protothon Winner)'] },
    threejs: { title: 'Three.js', level: 'Project Experience', summary: 'Integrated real Blender GLB scenes, OrbitControls, VideoTexture TV playback, WebGL particle portraits & intro flythrough.', usedIn: ['This Portfolio 3D Studio & Intro', 'Axiom Engine 2-way 3D simulations'] },
    katex: { title: 'KaTeX', level: 'Project Experience', summary: 'Crisp mathematical typesetting alongside step-by-step physics equation checking.', usedIn: ['Axiom Engine'] },
    prompteng: { title: 'Prompt Engineering', level: 'Certified · Applied', summary: 'Designing crisp constraints, context grounding, and deterministic multi-step prompts for code & product features.', usedIn: ['Anthropic Claude Code 101', 'OnCall Memory & Axiom Engine AI prompts'] },
    claudecode: { title: 'Claude Code 101', level: 'Anthropic Certified', summary: 'Structured agentic coding prompts, context management, and verification habits.', usedIn: ['Anthropic Claude Code 101 Certificate'] },
    aiflow: { title: 'AI Coding Workflows', level: 'Daily Practice', summary: 'Using AI coding assistants to move fast across unfamiliar stacks while reading diffs carefully and verifying manually.', usedIn: ['OnCall Memory', 'Portfolio Interactive WebGL Upgrades', 'Rapid Hackathon Builds'] },
    gemini: { title: 'Gemini API', level: 'Project Experience', summary: 'Step-by-step derivation hint generation connecting natural explanations to UI state.', usedIn: ['Axiom Engine'] },
    groq: { title: 'Groq API', level: 'Project Experience', summary: 'Low-latency LLM inference powering live incident triage suggestions.', usedIn: ['OnCall Memory'] },
    git: { title: 'Git', level: 'Core Daily Tool', summary: 'Clean feature branching, rebasing against upstream main, resolving merge conflicts, and atomic commits.', usedIn: ['15+ merged PRs across 11 repositories'] },
    github: { title: 'GitHub (15+ PRs)', level: 'Core Strength', summary: 'Issue triage, writing reproducible bug descriptions, CI verification, and responding to upstream maintainer reviews.', usedIn: ['checkstyle (#23537)', 'mitmproxy (#8694)', 'LeadOrbit', 'DineOS', 'gitcompare', 'Smart-Link-Intelligence'] },
    reviews: { title: 'PR Code Reviews', level: 'Core Practice', summary: 'Addressing maintainer feedback across multiple revision cycles on WoCS Level-2 & flagship open-source repos.', usedIn: ['4x WoCS Level-2 badges', 'checkstyle & mitmproxy upstream merges'] },
    vercel: { title: 'Vercel', level: 'Shipped Live', summary: 'Deploying live interactive web apps and portfolios with clean domain routing and fast static/bundle delivery.', usedIn: ['anurag-tiwari.vercel.app', 'oncall-memory.vercel.app', 'loglens-byteforce.vercel.app'] },
    vscode: { title: 'VS Code', level: 'Primary IDE', summary: 'Daily editor for frontend development, Git diff inspection, and local browser debugging.', usedIn: ['All Projects & OSS Contributions'] },
    restapi: { title: 'REST API Integration', level: 'Project Experience', summary: 'Connecting frontend screens to FastAPI, Express, and AI endpoints with clean loading/error states.', usedIn: ['LogLens (FastAPI backend)', 'OnCall Memory (Express + Groq)', 'LeadOrbit & DineOS PRs'] },
    byteforce: { title: 'Team Lead (Byteforce)', level: '1st Place Winner', summary: 'Led Team Byteforce at Bosscoder Protothon, coordinating architecture, scope, UI/UX execution, and final pitch.', usedIn: ['LogLens — Protothon Winner (Bosscoder)'] },
    astra: { title: 'Team Lead (ASTRA)', level: 'IIIT Kottayam Hackathon', summary: 'Led Team Astra at Techashy 2.0 Hackathon organised by IIIT Kottayam building ASTRA-I video analytics.', usedIn: ['ASTRA-I (Techashy 2.0, IIIT Kottayam)'] },
    wireframing: { title: 'UI/UX Wireframing', level: 'Core Practice', summary: 'Mapping clean screen flows and card hierarchy before coding UI components.', usedIn: ['LogLens Dashboard', 'OnCall Memory Views'] },
    pitching: { title: 'Hackathon Pitching', level: 'Tested Under Pressure', summary: 'Presenting live product demos and problem-solution framing cleanly to judges.', usedIn: ['Protothon (1st Place)', 'Techashy 2.0 (IIIT Kottayam)', 'Praxis (IIT Patna)', 'DevForge (Yugaantar 2026)'] },
    english: { title: 'English', level: 'Fluent', summary: 'Technical writing, upstream maintainer PR communication, documentation, and presentations.', usedIn: ['Open-Source PRs', 'Hackathon Pitches', 'Praxis PM Case'] },
    hindi: { title: 'Hindi', level: 'Native / Fluent', summary: 'Everyday team coordination and collaboration across campus cohorts and hackathons.', usedIn: ['Team Byteforce', 'Team Astra', 'Team Hunter'] },
    russian: { title: 'Russian (learning)', level: 'In Progress', summary: 'Studying vocabulary and script out of curiosity and love for global engineering communities.', usedIn: ['Personal Language Goal'] },
    japanese: { title: 'Japanese (learning)', level: 'In Progress', summary: 'Learning foundational phrases and script alongside computer science studies.', usedIn: ['Personal Language Goal'] },
  };

  const skillDialog = document.getElementById('skillDialog');
  const skillDialogTitle = document.getElementById('skillDialogTitle');
  const skillDialogBody = document.getElementById('skillDialogBody');
  const closeSkillDialog = document.getElementById('closeSkillDialog');

  if (skillDialog && skillDialogTitle && skillDialogBody) {
    document.querySelectorAll('.skill-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const info = skillCatalog[btn.dataset.skill];
        if (!info) return;
        skillDialogTitle.textContent = info.title;
        skillDialogBody.innerHTML = `
          <span class="ptag ptag-accent">${info.level}</span>
          <p style="margin-top:12px">${info.summary}</p>
          <h3>Where I Used This</h3>
          <ul>${info.usedIn.map(item => `<li>${item}</li>`).join('')}</ul>
        `;
        skillDialog.showModal();
      });
    });
    if (closeSkillDialog) closeSkillDialog.addEventListener('click', () => skillDialog.close());
    skillDialog.addEventListener('click', e => {
      if (e.target === skillDialog) skillDialog.close();
    });
  }

  /* ---------- REAL CERTIFICATE VIEWER MODAL ---------- */
  const certCatalog = {
    protothon: {
      title: 'Winner — Protothon Hackathon (2026)',
      issuer: 'Bosscoder School of Technology · Team ByteForce',
      caption: 'Awarded 1st Place for leading Team ByteForce and designing the end-to-end UI/UX for LogLens.',
      img: 'assets/certificates/protothon-winner.jpg',
    },
    techashy: {
      title: 'Techashy 2.0 Hackathon (2026)',
      issuer: 'Indian Institute of Information Technology (IIIT) Kottayam · Team Astra',
      caption: 'Certificate of Participation from Bosscoder School of Technology as Team Astra.',
      img: 'assets/certificates/techashy-iiitk.jpg',
    },
    praxis: {
      title: 'Praxis — Product Management Case Study Competition',
      issuer: 'Indian Institute of Technology (IIT) Patna × Gradient Learning · Team Hunter',
      caption: 'Certificate of Participation via Unstop representing Bosscoder School of Technology.',
      img: 'assets/certificates/praxis-iitp.jpg',
    },
    claudecode: {
      title: 'Claude Code 101 — Certificate of Completion',
      issuer: 'Anthropic',
      caption: 'Completed Claude Code 101 covering structured prompt design and reliable agentic coding workflows.',
      img: 'assets/certificates/claude-code-101.jpg',
    },
    devforge: {
      title: 'DevForge Hackathon — Yugaantar 2026',
      issuer: 'Scaler School of Technology, Bengaluru · 26–27 Nov 2026',
      caption: 'Verified participation certificate (yugaantar.org/certificates/m575zff1cww74ad657868kx1y18hmx7d).',
      img: 'assets/certificates/devforge-yugaantar.jpg',
    },
    hackday: {
      title: 'Hackday — TrishulX',
      issuer: 'Unstop · Team Code Slayers',
      caption: 'Certificate of Participation in Hackday under TrishulX representing Bosscoder School of Technology.',
      img: 'assets/certificates/hackday-trishulx.jpg',
    },
  };

  const certDialog = document.getElementById('certDialog');
  const certDialogTitle = document.getElementById('certDialogTitle');
  const certDialogBody = document.getElementById('certDialogBody');
  const closeCertDialog = document.getElementById('closeCertDialog');

  if (certDialog && certDialogTitle && certDialogBody) {
    document.querySelectorAll('.ach[data-cert]').forEach(card => {
      card.addEventListener('click', () => {
        const cert = certCatalog[card.dataset.cert];
        if (!cert) return;
        certDialogTitle.textContent = cert.title;
        certDialogBody.innerHTML = `
          <span class="eyebrow">${cert.issuer}</span>
          <p style="margin-top:8px">${cert.caption}</p>
          <div class="cert-img-wrap">
            <img src="${cert.img}" alt="${cert.title}" />
          </div>
          <div class="dialog-links">
            <a class="btn primary small" href="${cert.img}" target="_blank" rel="noopener">Open Full Resolution ↗</a>
          </div>
        `;
        certDialog.showModal();
      });
    });
    if (closeCertDialog) closeCertDialog.addEventListener('click', () => certDialog.close());
    certDialog.addEventListener('click', e => {
      if (e.target === certDialog) certDialog.close();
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

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();
})();
