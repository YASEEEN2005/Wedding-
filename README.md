# Wedding Invitation — Scroll-Driven Editorial Website

A single-page, scroll-scrubbed Astro wedding invitation featuring a canvas hero film player, animated envelope-to-letter date reveal, ceremony itinerary with `.ics` calendar export, off-screen-pausing countdown, illustrated venue map, lightweight lightbox gallery, and WhatsApp RSVP generator.

## Quick Commands

```bash
npm run frames   # Extract/convert hero frames to optimized WebP + manifest.json
npm run dev      # Start local dev server
npm run build    # Build static site into dist/ (runs frames automatically if manifest missing)
npm run preview  # Preview production build locally
```

---

## How to Edit

### 1. Names, Dates, Venues, Story & WhatsApp Number
All text content, dates, event timings, venue details, story beats, gallery captions, and the RSVP WhatsApp number live in a single file:

- **`src/data/wedding.ts`** — look for `// DEMO` comments and replace each value with your own.

### 2. Theme Colors & Typography
- **`src/styles/theme.css`** — CSS custom properties (`--bg`, `--surface`, `--ink`, `--accent`, `--accent-2`, gradients, font stacks).
- **`src/styles/global.css`** — `@font-face` declarations pointing to self-hosted `.woff2` subsets in `public/fonts/`.

### 3. Swapping Hero Video or Frame Images
1. Place your new portrait PNG frames in `public/mobile/` and landscape video (`.mp4`) or PNG frames in `public/desktop/`.
2. Delete `public/frames/manifest.json` (and `_originals/desktop_frames/` if replacing the desktop video).
3. Run:
   ```bash
   npm run frames
   ```
   The script extracts frames (using `ffmpeg` if a video is present), converts everything to WebP under budget (`<= 12 MB` desktop, `<= 6 MB` mobile, `< 100 KB` per mobile frame), writes `public/frames/manifest.json`, and moves raw source files to `_originals/`.

### 4. Swapping Couple / Venue / Gallery Images
Replace the `.webp` pairs (`*-800.webp` and `*-400.webp`) and `og-cover.webp` inside `public/images/`, keeping each image under 120 KB for optimal mobile speed.

---

## Deployment

The production build outputs pure static HTML/CSS/JS/assets to `dist/`:

- **Netlify**: Connect repository → Build command: `npm run build` → Publish directory: `dist`
- **Vercel**: Framework preset: `Astro` → Build command: `npm run build` → Output directory: `dist`
- **Cloudflare Pages**: Build command: `npm run build` → Build output directory: `dist`
