# PLAN.md — Royal Moonlight Wedding Invitation

## 1. Findings from Docs
- **ZERO_LAG_PERFORMANCE_GUIDE.md**: Astro static HTML + selective hydration; pause 3D/loops when off-screen via `IntersectionObserver`; clamp `devicePixelRatio <= 1.5`; bypass WebGL/Lenis on touch (`pointer: coarse`); zero layout reads in scroll/mousemove (`ResizeObserver` cache); `gsap.quickTo()` for pointer tracking; clean teardown on navigation; Lenis synced to GSAP ticker with `lagSmoothing(0)`.
- **HERO_AND_BACKGROUND_EFFECTS.md**: Smooth scroll-driven `<body>` background/text transitions using pre-resolved `rgb()` values (`resolveColor`), transparent sections (`bg-transparent`), and zero CSS `transition-colors` fighting GSAP scrub; dispose WebGL contexts on leave/scroll-out.
- **INTERACTIVE_3D_MODEL_GUIDE.md**: Lazy-load Three.js only when near viewport, freeze render loop when off-screen, clamp rotation & DPR, skip completely on touch/low-end devices.

## 2. Assets & Frame Counts Detected
- **`public/mobile/`**: **160** continuous PNG frames (`frame_001.png`–`frame_160.png`), `720×1280` portrait, `213.79 MB` raw.
- **`public/desktop/`**: **1** H.264 MP4 video (`Couple_dancing_in_royal_ballroom_04a5f60c.mp4`), `1280×720` landscape, `10.03 s` @ `24 fps` (~240 frames). Extracted via local `ffmpeg` and converted to WebP via `sharp` (`step` & quality tuned to fit budgets, mobile frames strictly `< 100 KB` each).

## 3. Theme Palette (Derived from Reference Image + Hero Frames)
- **Mood**: Midnight Royal Ballroom → Warm Candlelit Ivory Letter → Twilight Velvet Finale.
- **Tokens (`src/styles/theme.css`)**:
  - `--bg`: `#0b0d1a` (midnight indigo) | `--bg-soft`: `#14172b` (deep ballroom navy)
  - `--surface`: `#f7f1e6` (warm parchment ivory) | `--ink`: `#181326` (velvet plum-black) / `#f6f2ff` (pearl light on dark)
  - `--ink-soft`: `#5a516b` (on ivory) / `#c8bfd9` (on dark)
  - `--accent`: `#d9a452` (candlelit antique gold) | `--accent-2`: `#b59ee6` (lavender-pearl shimmer)
  - `--line`: `rgba(217, 164, 82, 0.26)`
- **Typography**: Self-hosted subset `.woff2` — `Cormorant Garamond` (display serif), `Plus Jakarta Sans` (clean body sans), `Noto Serif Malayalam` (Malayalam accent lines).

## 4. Sections & Architecture
1. **Loader** — Monogram + real frame-fetch progress bar + blurred first-frame poster; 20s hard timeout & nearest-frame fallback.
2. **Hero** — Pinned `100svh` canvas (`FramePlayer`, 20-bitmap sliding window, off-main-thread `createImageBitmap`) + 4 progress text beats + scroll cue.
3. **Letter Reveal** — Pinned envelope-to-letter scroll sequence revealing weekday, day, month, year, and muhurtham + subtle CSS petals (max 12) + lazy desktop-only Three.js stardust/seal accent (disposed off-screen).
4. **Couple** — Aarav & Anjali cards with generated portraits & transform parallax.
5. **Our Story** — 4 timeline beats with scroll-triggered reveal.
6. **Events** — Engagement/Haldi, Wedding Ceremony, Reception + client-side `.ics` calendar download.
7. **Countdown** — 1 Hz text/transform flip timer, paused off-screen.
8. **Venue** — Illustrated static map + "Open in Google Maps" button (no iframe).
9. **Gallery** — 6 curated WebP images in responsive grid + lightweight keyboard-accessible lightbox.
10. **RSVP** — Client-side form generating pre-filled `https://wa.me/...` link.
11. **Blessing & Footer** — Families, Malayalam blessing, music toggle (off by default, lazy audio), "Back to top".

## 5. Performance Budget
- **Frames**: Desktop WebP ≤ `12 MB` total (`1280×720`); Mobile WebP ≤ `6 MB` total (`720×1280`, **every frame < 100 KB**).
- **Initial JS**: `≤ 90 KB` gzipped (below-fold & Three.js code-split & dynamically imported).
- **Non-frame images**: `≤ 120 KB` each, `≤ 1.5 MB` total (2-width WebP `srcset`).
- **Runtime**: Transform/opacity animations only; `content-visibility: auto`; adaptive low-end tier (DPR `1.0`, every 2nd frame, word-level reveals, 0 WebGL). Target Lighthouse Mobile Performance ≥ 95, CLS = 0.
