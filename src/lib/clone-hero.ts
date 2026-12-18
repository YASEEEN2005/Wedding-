import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import { detectPerfProfile } from "./perf";
import { initSmoothScroll, scrollToTarget } from "./scroll";
import { getVideoPaths, pickVideoVariant, preloadHeroVideo, type VideoVariant } from "./video-loader";

gsap.registerPlugin(ScrollTrigger);

export async function initCloneHero(): Promise<void> {
  const loader = document.getElementById("site-loader");
  const loaderBar = document.getElementById("loader-bar");
  const loaderPct = document.getElementById("loader-pct");
  const loaderStatus = document.getElementById("loader-status");

  const openingSection = document.getElementById("opening-section");
  const heroVideo = document.getElementById("hero-video") as HTMLVideoElement | null;
  const heroTap = document.getElementById("hero-tap") as HTMLButtonElement | null;
  const heroEndCard = document.getElementById("hero-end-card");

  if (!openingSection || !heroVideo) return;

  const perf = detectPerfProfile();
  let activeVariant: VideoVariant = pickVideoVariant();
  let currentBlobUrl: string | null = null;

  const updateProgressUI = (pct: number) => {
    if (loaderBar) loaderBar.style.transform = `scaleX(${pct / 100})`;
    if (loaderPct) loaderPct.textContent = `${pct}%`;
    if (loaderStatus && pct >= 95) loaderStatus.textContent = "Opening invitation";
  };

  const attachVariantVideo = async (variant: VideoVariant, withProgress: boolean) => {
    const { videoUrl, posterUrl } = getVideoPaths(variant);
    heroVideo.poster = posterUrl;

    const loaded = await preloadHeroVideo({
      url: videoUrl,
      onProgress: withProgress ? updateProgressUI : () => {},
      timeoutMs: 20000,
    });

    if (currentBlobUrl && currentBlobUrl !== loaded.src) {
      URL.revokeObjectURL(currentBlobUrl);
    }
    currentBlobUrl = loaded.isBlob ? loaded.src : null;

    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      heroVideo.addEventListener("loadeddata", finish, { once: true });
      heroVideo.addEventListener("canplay", finish, { once: true });
      window.setTimeout(finish, 2500);
      heroVideo.src = loaded.src;
      heroVideo.load();
    });
  };

  document.documentElement.style.overflow = "hidden";
  await attachVariantVideo(activeVariant, true);

  document.documentElement.style.overflow = "";
  window.dispatchEvent(new CustomEvent("wedding:ready"));
  if (loader) {
    loader.classList.add("is-leaving");
    window.setTimeout(() => loader.remove(), 900);
  }

  await initSmoothScroll();

  let endRevealed = false;
  let hasStarted = false;

  const showEndCard = () => {
    if (endRevealed) return;
    endRevealed = true;
    openingSection.classList.add("is-complete");
    heroEndCard?.setAttribute("aria-hidden", "false");
    if (heroTap) heroTap.hidden = true;
  };

  const resetToStart = () => {
    endRevealed = false;
    hasStarted = false;
    openingSection.classList.remove("is-playing", "is-complete");
    heroEndCard?.setAttribute("aria-hidden", "true");
    if (heroTap) heroTap.hidden = false;
    try {
      heroVideo.pause();
      heroVideo.currentTime = 0;
    } catch {}
  };

  const startPlayback = async () => {
    if (hasStarted && !heroVideo.paused) return;
    hasStarted = true;
    openingSection.classList.add("is-playing");
    if (heroTap) heroTap.hidden = true;

    try {
      await heroVideo.play();
    } catch {
      // If autoplay/playback is blocked by browser policy, reveal final state gracefully
      showEndCard();
    }
  };

  if (perf.reducedMotion) {
    const dur = Number.isFinite(heroVideo.duration) && heroVideo.duration > 1 ? heroVideo.duration : 16;
    try {
      heroVideo.currentTime = Math.max(0, dur - 0.15);
    } catch {}
    showEndCard();
  }

  heroTap?.addEventListener("click", () => {
    void startPlayback();
  });

  // Reveal couple name, date & description at ~14s (before/as the 16.4s video concludes)
  heroVideo.addEventListener("timeupdate", () => {
    if (!hasStarted || endRevealed) return;
    const dur = Number.isFinite(heroVideo.duration) && heroVideo.duration > 0 ? heroVideo.duration : 16.4;
    const triggerAt = Math.min(14.0, Math.max(0, dur - 2.2));
    if (heroVideo.currentTime >= triggerAt) {
      showEndCard();
    }
  });

  heroVideo.addEventListener("ended", () => {
    showEndCard();
    openingSection.classList.remove("is-playing");
  });

  // Pause video automatically when scrolled out of view to save battery/CPU
  const visObs = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting && !heroVideo.paused) {
        heroVideo.pause();
      }
    },
    { threshold: 0.05 }
  );
  visObs.observe(openingSection);

  // Replay from Finale button
  window.addEventListener("wedding:replay", () => {
    scrollToTarget(0);
    window.setTimeout(() => {
      resetToStart();
      void startPlayback();
    }, 450);
  });

  // ===== Keepsake 3D Hinged Save-the-Date Box (--opening: 0 -> 1) =====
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

  // Re-pick mobile vs desktop video variant if orientation flips before playback finishes
  let resizeTimer: number | undefined;
  const handleOrientation = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(async () => {
      const next = pickVideoVariant();
      if (next !== activeVariant) {
        activeVariant = next;
        const wasPlaying = !heroVideo.paused;
        const savedTime = heroVideo.currentTime || 0;
        await attachVariantVideo(next, false);
        try {
          heroVideo.currentTime = savedTime;
          if (wasPlaying) void heroVideo.play();
        } catch {}
      }
    }, 300);
  };
  window.addEventListener("orientationchange", handleOrientation, { passive: true });
  window.addEventListener("resize", handleOrientation, { passive: true });
}
