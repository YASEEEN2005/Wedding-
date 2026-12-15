import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import { detectPerfProfile } from "./perf";

export function initLetterReveal(): void {
  const section = document.getElementById("letter-section");
  if (!section) return;

  const perf = detectPerfProfile();
  const wrap = section.querySelector<HTMLElement>("[data-envelope-wrap]");
  const envelope = section.querySelector<HTMLElement>("[data-envelope]");
  const flap = section.querySelector<HTMLElement>("[data-flap]");
  const seal = section.querySelector<HTMLElement>("[data-seal]");
  const card = section.querySelector<HTMLElement>("[data-letter-card]");
  const dateLine = section.querySelector<HTMLElement>("[data-date-line]");
  const step1 = section.querySelector<HTMLElement>('[data-date-step="1"]');
  const step2 = section.querySelector<HTMLElement>('[data-date-step="2"]');
  const step3 = section.querySelector<HTMLElement>('[data-date-step="3"]');
  const step4 = section.querySelector<HTMLElement>('[data-date-step="4"]');
  const step5 = Array.from(section.querySelectorAll<HTMLElement>('[data-date-step="5"]'));

  // Lazy-load optional Three.js celestial dust ONLY on desktop non-low-end when near view
  let threeCtrl: { setActive: (on: boolean) => void; destroy: () => void } | null = null;
  let threeLoading = false;
  const host3d = document.getElementById("letter-3d-host");

  const sectionObserver = new IntersectionObserver(
    async ([entry]) => {
      const visible = entry.isIntersecting;
      section.classList.toggle("is-sleeping", !visible);

      if (!perf.allowWebGL || !host3d) return;

      if (visible) {
        if (!threeCtrl && !threeLoading) {
          threeLoading = true;
          try {
            const { mountAmbientDust } = await import("./three-ambient");
            // Check again in case user already scrolled past while chunk loaded
            threeCtrl = mountAmbientDust(host3d, perf.dprCap);
          } catch {
            // Silently fall back to CSS petals
          } finally {
            threeLoading = false;
          }
        }
        threeCtrl?.setActive(true);
      } else if (threeCtrl) {
        // Dispose Three.js geometry, materials & renderer cleanly when leaving screen
        threeCtrl.destroy();
        threeCtrl = null;
      }
    },
    { rootMargin: "200px 0px" }
  );
  sectionObserver.observe(section);

  if (perf.reducedMotion) {
    return;
  }

  const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

  const applyLetterProgress = (p: number) => {
    // 1. Envelope rises into center (0.00 -> 0.18)
    const rise = seg(p, 0.0, 0.18);
    if (wrap) {
      wrap.style.opacity = String(0.15 + rise * 0.85);
      wrap.style.transform = `translate3d(0, ${(1 - rise) * 70}px, 0)`;
    }

    // 2. Wax seal breaks/fades (0.16 -> 0.28) & flap opens (0.18 -> 0.36)
    const sealFade = 1 - seg(p, 0.16, 0.28);
    if (seal) {
      seal.style.opacity = String(sealFade);
      seal.style.transform = `scale(${1 + (1 - sealFade) * 0.35})`;
    }

    const flapOpen = seg(p, 0.18, 0.36);
    if (flap) {
      flap.style.transform = `rotateX(${flapOpen * 176}deg)`;
      flap.style.zIndex = flapOpen > 0.5 ? "1" : "4";
    }

    // 3. Letter slides out of envelope & scales to readable size (0.32 -> 0.58)
    const pullOut = seg(p, 0.32, 0.58);
    if (card) {
      // Smoothly lift up out of pocket and settle centered at scale 1
      const y = pullOut < 0.45 ? 60 - (pullOut / 0.45) * 105 : -45 + ((pullOut - 0.45) / 0.55) * 45;
      const scale = 0.76 + pullOut * 0.24;
      const opacity = seg(p, 0.3, 0.44);
      card.style.opacity = String(opacity);
      card.style.transform = `translate3d(0, ${y}px, 0) scale(${scale})`;
      card.style.zIndex = pullOut > 0.35 ? "6" : "2";
    }

    // Envelope recedes downward gracefully once letter is out (0.44 -> 0.64)
    const envFade = 1 - seg(p, 0.44, 0.64);
    if (envelope) {
      envelope.style.opacity = String(envFade);
      envelope.style.transform = `translate3d(0, ${(1 - envFade) * 90}px, 0) scale(${0.92 + envFade * 0.08})`;
    }

    // 4. Staggered masked date reveals (weekday -> day -> month -> year -> line & time)
    const applyMask = (el: HTMLElement | null, prog: number) => {
      if (!el) return;
      el.style.opacity = String(prog);
      el.style.transform = `translate3d(0, ${(1 - prog) * 105}%, 0)`;
    };

    applyMask(step1, seg(p, 0.52, 0.64));
    applyMask(step2, seg(p, 0.58, 0.7));
    applyMask(step3, seg(p, 0.64, 0.76));
    applyMask(step4, seg(p, 0.68, 0.8));

    const lineProg = seg(p, 0.73, 0.84);
    if (dateLine) {
      dateLine.style.transform = `scaleX(${lineProg})`;
    }

    const metaProg = seg(p, 0.76, 0.88);
    for (const el of step5) {
      el.style.opacity = String(metaProg);
      el.style.transform = `translate3d(0, ${(1 - metaProg) * 14}px, 0)`;
    }
  };

  applyLetterProgress(0);

  // Subtle 3D stationery tilt on desktop using gsap.quickTo + ResizeObserver metrics (zero reflow)
  if (!perf.isTouch && perf.tier !== "low" && wrap) {
    const stage = document.getElementById("letter-stage");
    if (stage) {
      let cx = window.innerWidth * 0.5;
      let cy = window.innerHeight * 0.5;
      const ro = new ResizeObserver(() => {
        const r = stage.getBoundingClientRect();
        cx = r.left + r.width * 0.5;
        cy = r.top + r.height * 0.5;
      });
      ro.observe(stage);

      const tiltX = gsap.quickTo(wrap, "rotateX", { duration: 0.4, ease: "power3.out" });
      const tiltY = gsap.quickTo(wrap, "rotateY", { duration: 0.4, ease: "power3.out" });
      let inLetter = false;

      const vis = new IntersectionObserver(([e]) => {
        inLetter = e.isIntersecting;
        if (!inLetter) {
          tiltX(0);
          tiltY(0);
        }
      });
      vis.observe(section);

      window.addEventListener(
        "mousemove",
        (e) => {
          if (!inLetter) return;
          const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 420));
          const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 360));
          tiltY(dx * 4.5);
          tiltX(-dy * 3.5);
        },
        { passive: true }
      );
    }
  }

  ScrollTrigger.create({
    trigger: section,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (self) => applyLetterProgress(self.progress),
  });
}
