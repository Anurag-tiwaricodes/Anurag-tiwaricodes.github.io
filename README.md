# Anurag Tiwari — Frontend Developer Portfolio & ATS Resume

Interactive GitHub Pages portfolio (`https://anurag-tiwaricodes.github.io/`) paired with an ATS-optimized 1-page Frontend Developer resume (`resume.pdf`).

## Architecture & Interactive Effects

- `index.html` & `src/main.js` — Main portfolio layout matching the dark/light Indigo-Cyan design system (`Space Grotesk`, `Inter`, `JetBrains Mono`).
- `src/styles/effects.css` — Shared styling, responsive rules, `prefers-reduced-motion` safeguards, and strict `cursor: default !important` enforcement for `VenomButton`.
- `src/components/ParticlePortrait.js` — Hero WebGL 3D point-cloud portrait from `profile.jpg` with luminance Z-relief and spring cursor displacement.
- `src/components/VenomButton.js` — Glossy obsidian pill CTA (`#heroVenomMount` and `#contactVenomMount`) with Canvas spring-physics symbiote tendrils & standard arrow cursor lock.
- `src/components/LiquidDistortion.js` — Scroll-driven WebGL GLSL Simplex-noise melt transition between Hero and Stats/About.
- `src/components/SpiralGallery.js` — 3D helical orbiting project showcase with drag/wheel inertia and Case Study modal triggers.
- `src/components/ImageAccordion.js` — Expand, squeeze & `blur(5px)` horizontal showcase panels (`#highlights`).
- `src/components/AsciiAnimation.js` — Real-time monospace ASCII stream (` .:-=+*#%@`) with cursor ripple and optional `videoSrc` config hook.
- `assets/cards/*.svg` — Vector project/highlight card visuals.
- `resume.pdf`, `resume.html`, `resume.txt` — 1-page Frontend Developer ATS resume.

## Updating the Resume PDF

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --no-pdf-header-footer \
  --print-to-pdf="resume.pdf" "file://$(pwd)/resume.html"
```
