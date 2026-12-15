import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import type Lenis from "lenis";
import { detectPerfProfile } from "./perf";

gsap.registerPlugin(ScrollTrigger);

let lenisInstance: Lenis | null = null;
let tickerAdded = false;
let resizeTimer: number | null = null;

export async function initSmoothScroll(): Promise<Lenis | null> {
  const perf = detectPerfProfile();

  // Disable Lenis completely on touch devices and reduced-motion (per docs & spec)
  if (perf.isTouch || perf.reducedMotion) {
    setupResizeRefresh();
    return null;
  }

  if (lenisInstance) return lenisInstance;

  const { default: LenisCtor } = await import("lenis");
  const lenis = new LenisCtor({
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });

  lenis.on("scroll", ScrollTrigger.update);

  if (!tickerAdded) {
    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);
    tickerAdded = true;
  }

  lenisInstance = lenis;
  setupResizeRefresh();
  return lenis;
}

function setupResizeRefresh(): void {
  if (resizeTimer !== null) return;
  let timer: number | undefined;
  window.addEventListener(
    "resize",
    () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        ScrollTrigger.refresh();
      }, 180);
    },
    { passive: true }
  );
  resizeTimer = 0;
}

/**
 * Shared scrollTo helper used by "Back to top" and anchor links.
 */
export function scrollToTarget(target: number | string | HTMLElement): void {
  const perf = detectPerfProfile();
  if (lenisInstance && !perf.reducedMotion) {
    lenisInstance.scrollTo(target, { duration: 1.25 });
    return;
  }
  if (typeof target === "number") {
    window.scrollTo({
      top: target,
      behavior: perf.reducedMotion ? "auto" : "smooth",
    });
    return;
  }
  const el =
    typeof target === "string"
      ? document.querySelector<HTMLElement>(target)
      : target;
  el?.scrollIntoView({ behavior: perf.reducedMotion ? "auto" : "smooth" });
}
