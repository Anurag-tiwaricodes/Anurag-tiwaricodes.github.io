/**
 * Browser runtime config mirror of src/config/studioProjects.ts
 * Maps the 5 physical studio CD discs to their `/videos/*.mp4` paths.
 */
(function (global) {
  'use strict';

  global.STUDIO_PROJECTS = [
    {
      id: 'loglens',
      num: '01',
      title: 'LogLens',
      subtitle: '1st Place — Protothon · 10,000+ Raw Logs to Ranked Triggers',
      color: '#38bdf8',
      caseNode: 'CD_Case_01',
      discNode: 'CD_Disc_01',
      videoSrc: '/videos/01-loglens.mp4',
      fallbackFilename: '01-loglens.mp4',
      live: 'https://loglens-byteforce.vercel.app',
      github: 'https://github.com/Anurag-tiwaricodes/LogLens_Protothon',
    },
    {
      id: 'oncall',
      num: '02',
      title: 'OnCall Memory',
      subtitle: 'AI Incident-Response Frontend · Hindsight & Groq Workflows',
      color: '#10b981',
      caseNode: 'CD_Case_02',
      discNode: 'CD_Disc_02',
      videoSrc: '/videos/02-oncall-memory.mp4',
      fallbackFilename: '02-oncall-memory.mp4',
      live: 'https://oncall-memory.vercel.app',
      github: 'https://github.com/Anurag-tiwaricodes/oncall-memory',
    },
    {
      id: 'axiom',
      num: '03',
      title: 'Axiom Engine',
      subtitle: 'Handwritten Physics Verifier & 2-Way Three.js Simulations',
      color: '#f59e0b',
      caseNode: 'CD_Case_03',
      discNode: 'CD_Disc_03',
      videoSrc: '/videos/03-axiom-engine.mp4',
      fallbackFilename: '03-axiom-engine.mp4',
      live: '',
      github: 'https://github.com/Anurag-tiwaricodes/axiom-engine',
    },
    {
      id: 'oss-flagship',
      num: '04',
      title: 'checkstyle & mitmproxy',
      subtitle: 'Upstream PRs #23537 & #8694 Merged in Developer Tooling',
      color: '#818cf8',
      caseNode: 'CD_Case_04',
      discNode: 'CD_Disc_04',
      videoSrc: '/videos/04-checkstyle-mitmproxy.mp4',
      fallbackFilename: '04-checkstyle-mitmproxy.mp4',
      live: '',
      github: 'https://github.com/Anurag-tiwaricodes',
    },
    {
      id: 'oss-security',
      num: '05',
      title: 'Security & Reliability PRs',
      subtitle: 'WoCS Level-2 × 4 · OAuth Hardening, CSV Guards & Webhooks',
      color: '#ec4899',
      caseNode: 'CD_Case_05',
      discNode: 'CD_Disc_05',
      videoSrc: '/videos/05-security-prs.mp4',
      fallbackFilename: '05-security-prs.mp4',
      live: '',
      github: 'https://github.com/Anurag-tiwaricodes',
    },
  ];
})(window);
