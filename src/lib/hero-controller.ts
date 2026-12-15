import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import { FramePlayer } from "./frame-player";
import { loadHeroFrames, pickVariant, type FramesManifest, type VariantKey } from "./frame-loader";
import { detectPerfProfile, onPerfTierChange } from "./perf";
import { initSmoothScroll } from "./scroll";
import { resolveColor } from "./resolve-colors";

gsap.registerPlugin(ScrollTrigger);

export async function initHeroExperience(manifest: FramesManifest): Promise<void> {
  const loader = document.getElementById("site-loader");
  const loaderBar = document.getElementById("loader-bar");
  const loaderPct = document.getElementById("loader-pct");
  const loaderStatus = document.getElementById("loader-status");
  const heroSection = document.getElementById("hero-section");
  const heroStage = document.getElementById("hero-stage");
  const canvas = document.getElementById("hero-canvas") as HTMLCanvasElement | null;
  const poster = document.getElementById("hero-poster") as HTMLImageElement | null;

  if (!heroSection || !heroStage || !canvas) return;

  const perf = detectPerfProfile();
  let activeVariant: VariantKey = pickVariant();

  if (poster) {
    poster.src =
      activeVariant === "mobile" ? manifest.mobile.placeholder : manifest.desktop.placeholder;
  }

  // Lock page scroll while frames preload
  document.documentElement.style.overflow = "hidden";

  const updateProgressUI = (pct: number) => {
    if (loaderBar) loaderBar.style.transform = `scaleX(${pct / 100})`;
    if (loaderPct) loaderPct.textContent = `${pct}%`;
    if (loaderStatus && pct >= 95) loaderStatus.textContent = "Opening invitation";
  };

  let frameSet = await loadHeroFrames({
    manifest,
    variant: activeVariant,
    frameStep: perf.frameStep,
    onProgress: updateProgressUI,
    timeoutMs: 20000,
  });

  const player = new FramePlayer({
    canvas,
    stage: heroStage,
    frames: frameSet,
    isTouch: perf.isTouch,
    dprCap: perf.dprCap,
  });

  // Ensure frame 0 is decoded & painted onto canvas before dismissing loader
  await player.ready();

  // React to adaptive quality adjustments
  onPerfTierChange((nextPerf) => {
    player.setDprCap(nextPerf.dprCap);
  });

  // Unlock scrolling and dismiss loader smoothly (transform + opacity only)
  document.documentElement.style.overflow = "";
  window.dispatchEvent(new CustomEvent("wedding:ready"));
  if (loader) {
    loader.classList.add("is-leaving");
    window.setTimeout(() => {
      loader.remove();
    }, 900);
  }

  await initSmoothScroll();

  if (perf.reducedMotion) {
    // Show static frame 0 for reduced motion
    player.setProgress(0);
    return;
  }

  // Sleep hero FramePlayer when scrolled > 1 viewport away
  const heroObserver = new IntersectionObserver(
    ([entry]) => {
      player.setSleeping(!entry.isIntersecting);
    },
    { rootMargin: "100% 0px 100% 0px" }
  );
  heroObserver.observe(heroSection);

  // Cache beat elements once (zero DOM queries inside scroll callbacks)
  const beat1 = heroStage.querySelector<HTMLElement>('[data-beat="1"]');
  const beat2 = heroStage.querySelector<HTMLElement>('[data-beat="2"]');
  const beat3 = heroStage.querySelector<HTMLElement>('[data-beat="3"]');
  const cue = heroStage.querySelector<HTMLElement>('[data-beat="cue"]');
  const chars = Array.from(heroStage.querySelectorAll<HTMLElement>("[data-char]"));
  const words = Array.from(heroStage.querySelectorAll<HTMLElement>("[data-word]"));
  const useWordReveal = perf.isTouch || perf.tier === "low";

  const applyBeats = (p: number) => {
    // Scroll cue fades out immediately on first scroll
    if (cue) {
      const cueAlpha = p <= 0.06 ? 1 - p / 0.06 : 0;
      cue.style.opacity = String(cueAlpha);
      cue.style.transform = `translate3d(-50%, ${(1 - cueAlpha) * 10}px, 0)`;
    }

    // Beat 1: Save the date + monogram (0.00 -> 0.23)
    if (beat1) {
      const fadeOut = p < 0.14 ? 1 : Math.max(0, 1 - (p - 0.14) / 0.09);
      beat1.style.opacity = String(fadeOut);
      beat1.style.transform = `translate3d(0, ${(1 - fadeOut) * -18}px, 0)`;
    }

    // Beat 2: Couple's names (0.20 -> 0.56)
    if (beat2) {
      let alpha = 0;
      if (p >= 0.2 && p < 0.3) alpha = (p - 0.2) / 0.1;
      else if (p >= 0.3 && p <= 0.46) alpha = 1;
      else if (p > 0.46 && p <= 0.56) alpha = 1 - (p - 0.46) / 0.1;
      beat2.style.opacity = String(Math.max(0, Math.min(1, alpha)));
      beat2.style.transform = `translate3d(0, ${(1 - alpha) * 16}px, 0)`;

      const revealProgress = p <= 0.2 ? 0 : p >= 0.33 ? 1 : (p - 0.2) / 0.13;
      if (useWordReveal) {
        for (let i = 0; i < words.length; i++) {
          const local = Math.max(0, Math.min(1, (revealProgress - i * 0.12) / 0.7));
          words[i].style.transform = `translate3d(0, ${(1 - local) * 18}px, 0)`;
          words[i].style.opacity = String(local);
        }
      } else {
        const len = Math.max(1, chars.length);
        for (let i = 0; i < len; i++) {
          const start = (i / len) * 0.45;
          const local = Math.max(0, Math.min(1, (revealProgress - start) / 0.55));
          chars[i].style.transform = `translate3d(0, ${(1 - local) * 105}%, 0)`;
        }
      }
    }

    // Beat 3: We are getting married + Malayalam line (0.56 -> 0.90)
    if (beat3) {
      let alpha = 0;
      if (p >= 0.56 && p < 0.66) alpha = (p - 0.56) / 0.1;
      else if (p >= 0.66 && p <= 0.82) alpha = 1;
      else if (p > 0.82 && p <= 0.92) alpha = 1 - (p - 0.82) / 0.1;
      beat3.style.opacity = String(Math.max(0, Math.min(1, alpha)));
      beat3.style.transform = `translate3d(0, ${(1 - alpha) * 18}px, 0)`;
    }
  };

  applyBeats(0);

  ScrollTrigger.create({
    trigger: heroSection,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (self) => {
      player.setProgress(self.progress);
      applyBeats(self.progress);
    },
  });

  // Scroll-driven body theme transition (HERO_AND_BACKGROUND_EFFECTS.md pattern)
  const darkBg = resolveColor("--bg");
  const darkInk = resolveColor("--ink");
  const lightBg = resolveColor("--surface");
  const lightInk = resolveColor("--ink-dark");

  const letterSection = document.getElementById("letter-section");
  if (letterSection) {
    gsap.fromTo(
      "body",
      { backgroundColor: darkBg, color: darkInk },
      {
        backgroundColor: lightBg,
        color: lightInk,
        ease: "none",
        scrollTrigger: {
          trigger: letterSection,
          start: "top 85%",
          end: "top 25%",
          scrub: true,
          invalidateOnRefresh: true,
        },
      }
    );
  }

  // Re-pick variant once on orientation flip (debounced)
  let variantTimer: number | undefined;
  let switching = false;
  const handleResizeVariant = () => {
    window.clearTimeout(variantTimer);
    variantTimer = window.setTimeout(async () => {
      const next = pickVariant();
      if (next !== activeVariant && !switching) {
        switching = true;
        activeVariant = next;
        frameSet = await loadHeroFrames({
          manifest,
          variant: next,
          frameStep: detectPerfProfile().frameStep,
          onProgress: () => {},
          timeoutMs: 15000,
        });
        player.swapFrameSet(frameSet);
        switching = false;
      }
    }, 280);
  };
  window.addEventListener("orientationchange", handleResizeVariant, { passive: true });
  window.addEventListener("resize", handleResizeVariant, { passive: true });
}
