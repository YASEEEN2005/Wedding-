import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import { FramePlayer } from "./frame-player";
import { loadHeroFrames, pickVariant, type FramesManifest, type VariantKey } from "./frame-loader";
import { detectPerfProfile, onPerfTierChange } from "./perf";
import { initSmoothScroll, scrollToTarget } from "./scroll";

gsap.registerPlugin(ScrollTrigger);

export async function initCloneHero(manifest: FramesManifest): Promise<void> {
  const loader = document.getElementById("site-loader");
  const loaderBar = document.getElementById("loader-bar");
  const loaderPct = document.getElementById("loader-pct");
  const loaderStatus = document.getElementById("loader-status");

  const openingSection = document.getElementById("opening-section");
  const filmMount = document.getElementById("film-mount");
  const canvas = document.getElementById("hero-canvas") as HTMLCanvasElement | null;
  const poster = document.getElementById("hero-poster") as HTMLImageElement | null;
  const watchBtn = document.getElementById("watch");
  const nextLink = document.getElementById("film-next");
  const danceTitle = document.getElementById("dance-title");

  if (!openingSection || !filmMount || !canvas) return;

  const perf = detectPerfProfile();
  let activeVariant: VariantKey = pickVariant();

  filmMount.dataset.variant = activeVariant;
  if (poster) {
    poster.src =
      activeVariant === "mobile" ? manifest.mobile.placeholder : manifest.desktop.placeholder;
  }

  document.documentElement.style.overflow = "hidden";

  const updateProgressUI = (pct: number) => {
    if (loaderBar) loaderBar.style.transform = `scaleX(${pct / 100})`;
    if (loaderPct) loaderPct.textContent = `${pct}%`;
    if (loaderStatus && pct >= 95) loaderStatus.textContent = "Preparing the keepsake";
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
    stage: filmMount,
    frames: frameSet,
    isTouch: perf.isTouch,
    dprCap: perf.dprCap,
  });

  await player.ready();
  onPerfTierChange((next) => player.setDprCap(next.dprCap));

  document.documentElement.style.overflow = "";
  window.dispatchEvent(new CustomEvent("wedding:ready"));
  if (loader) {
    loader.classList.add("is-leaving");
    window.setTimeout(() => loader.remove(), 900);
  }

  await initSmoothScroll();

  // Sleep hero FramePlayer when scrolled past opening
  const heroObs = new IntersectionObserver(
    ([entry]) => {
      player.setSleeping(!entry.isIntersecting);
    },
    { rootMargin: "100% 0px 100% 0px" }
  );
  heroObs.observe(openingSection);

  // Playback controller for the Opening Invitation Film
  let filmTween: gsap.core.Tween | null = null;
  const state = { progress: 0 };

  const revealFinishedHero = () => {
    openingSection.classList.remove("is-playing");
    openingSection.classList.add("is-finished");
    danceTitle?.classList.add("visible");
    if (nextLink) nextLink.hidden = false;
  };

  const playOpeningFilm = (fromZero = false) => {
    if (perf.reducedMotion) {
      player.setProgress(1);
      revealFinishedHero();
      return;
    }
    if (fromZero) {
      state.progress = 0;
      player.setProgress(0);
      openingSection.classList.remove("is-finished");
      danceTitle?.classList.remove("visible");
      if (nextLink) nextLink.hidden = true;
    }
    if (openingSection.classList.contains("is-playing")) return;
    openingSection.classList.add("is-playing");

    filmTween?.kill();
    filmTween = gsap.to(state, {
      progress: 1,
      duration: fromZero ? 5.2 : Math.max(2.5, (1 - state.progress) * 5.2),
      ease: "power1.inOut",
      onUpdate: () => player.setProgress(state.progress),
      onComplete: revealFinishedHero,
    });
  };

  if (perf.reducedMotion) {
    player.setProgress(1);
    revealFinishedHero();
  }

  watchBtn?.addEventListener("click", () => playOpeningFilm(true));

  // If user scrolls directly into Keepsake without clicking Tap to Open, smoothly advance hero
  ScrollTrigger.create({
    trigger: openingSection,
    start: "top top",
    end: "bottom top",
    onLeave: () => {
      if (!openingSection.classList.contains("is-finished")) {
        state.progress = 1;
        player.setProgress(1);
        revealFinishedHero();
      }
    },
  });

  // Expose replay handler for Finale "Replay the opening" button
  window.addEventListener("wedding:replay", () => {
    scrollToTarget(0);
    window.setTimeout(() => playOpeningFilm(true), 450);
  });

  // ===== 2. Keepsake 3D Hinged Save-the-Date Box (--opening: 0 -> 1) =====
  const keepsake = document.getElementById("keepsake");
  const dateStage = document.getElementById("date-stage");
  const boxTrigger = document.getElementById("box-trigger");
  const keepsakeCard = document.getElementById("keepsake-card");

  if (keepsake && dateStage) {
    let manualOpen = false;
    const setOpening = (val: number) => {
      const clamped = Math.max(0, Math.min(1, val));
      dateStage.style.setProperty("--opening", clamped.toFixed(3));
      if (keepsakeCard) {
        if (clamped > 0.45) keepsakeCard.removeAttribute("inert");
        else keepsakeCard.setAttribute("inert", "");
      }
      if (boxTrigger) {
        boxTrigger.textContent = clamped > 0.6 ? "Close the keepsake" : "Open the keepsake";
      }
    };

    if (perf.reducedMotion) {
      setOpening(1);
    } else {
      ScrollTrigger.create({
        trigger: keepsake,
        start: "top 18%",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => {
          if (!manualOpen) setOpening(self.progress);
        },
      });

      const anim = { v: 0 };
      boxTrigger?.addEventListener("click", () => {
        const current = parseFloat(dateStage.style.getPropertyValue("--opening") || "0");
        const target = current > 0.5 ? 0 : 1;
        manualOpen = target === 1;
        anim.v = current;
        gsap.to(anim, {
          v: target,
          duration: 0.9,
          ease: "power2.out",
          onUpdate: () => setOpening(anim.v),
        });
      });
    }
  }

  // Re-pick mobile vs desktop variant on orientation change
  let variantTimer: number | undefined;
  let switching = false;
  const handleResizeVariant = () => {
    window.clearTimeout(variantTimer);
    variantTimer = window.setTimeout(async () => {
      const next = pickVariant();
      if (next !== activeVariant && !switching) {
        switching = true;
        activeVariant = next;
        filmMount.dataset.variant = next;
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
