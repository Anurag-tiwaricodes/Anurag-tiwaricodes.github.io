# Anurag Tiwari — Portfolio & Resume

Complete single-file portfolio (`index.html`) paired with an ATS-friendly 1-page resume (`resume.pdf`, generated from `resume.html`, plus plain text in `resume.txt`).

## Files

- `index.html` — Responsive portfolio site with dark/light theme toggle, animated OSS merge terminal, project case-study modals, filterable open-source PR log, copy-email toast, and Konami-code easter egg.
- `resume.pdf` — Ready-to-submit 1-page ATS-friendly PDF resume with clickable project and social links (linked directly from the portfolio's **Resume PDF** buttons).
- `resume.html` — Editable HTML/CSS print template used to generate `resume.pdf`.
- `resume.txt` — Plain-text resume copy for Overleaf, FlowCV, or application forms.

## Updating the Resume PDF

1. Edit `resume.html`.
2. Open `resume.html` in Chrome and print/save as PDF with **Margins: None** (the `@page` CSS sets the `0.42in / 0.5in` margins) and **Headers and footers: unchecked**, or run:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --no-pdf-header-footer \
  --print-to-pdf="resume.pdf" "file://$(pwd)/resume.html"
```

## Deploying to GitHub Pages (Free)

1. Create a public GitHub repository named `anurag-tiwaricodes.github.io`.
2. Upload `index.html` and `resume.pdf` (you can include `resume.html`, `resume.txt`, and `README.md` or just `index.html` + `resume.pdf`).
3. Go to **Settings → Pages**, set **Source** to `Deploy from a branch` (`main` / `/ (root)`), and save.
4. Your portfolio will be live at `https://anurag-tiwaricodes.github.io` and your resume at `https://anurag-tiwaricodes.github.io/resume.pdf`.
