# Studio TV Video Assets

Drop `.mp4` (H.264, `16:9` recommended, `playsInline` / web-optimized with `-movflags +faststart`) screen recordings or demo videos into this folder with these exact filenames:

- `01-loglens.mp4` — LogLens (1st Place — Protothon Hackathon)
- `02-oncall-memory.mp4` — OnCall Memory (AI Incident-Response Agent)
- `03-axiom-engine.mp4` — Axiom Engine (AI Physics Derivation & Three.js)
- `04-checkstyle-mitmproxy.mp4` — checkstyle & mitmproxy Open-Source PRs
- `05-security-prs.mp4` — Security & Reliability PRs (WoCS Level-2)

When running locally via `node scripts/dev_server.mjs`, files added here are detected automatically in `/videos/manifest.json`. For static hosting (Vercel / GitHub Pages), list any added filenames in `public/videos/manifest.json` so there are zero missing-file errors when unpopulated slots display the animated NO SIGNAL shader.
