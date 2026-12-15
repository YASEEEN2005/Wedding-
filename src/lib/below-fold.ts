import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import { detectPerfProfile } from "./perf";
import { resolveColor } from "./resolve-colors";
import { scrollToTarget } from "./scroll";
import type { Rings3DController } from "./three-rings";

gsap.registerPlugin(ScrollTrigger);

export function initBelowFold(): void {
  const perf = detectPerfProfile();

  // 1. Body transition back to midnight ballroom when the 3D Rings Showcase enters
  const ringsEl = document.getElementById("rings-section");
  const countdownEl = document.getElementById("countdown-section");
  const darkAnchor = ringsEl || countdownEl;
  if (darkAnchor && !perf.reducedMotion) {
    const lightBg = resolveColor("--surface");
    const lightInk = resolveColor("--ink-dark");
    const darkBg = resolveColor("--bg");
    const darkInk = resolveColor("--ink");

    gsap.fromTo(
      "body",
      { backgroundColor: lightBg, color: lightInk },
      {
        backgroundColor: darkBg,
        color: darkInk,
        ease: "none",
        scrollTrigger: {
          trigger: darkAnchor,
          start: "top 85%",
          end: "top 28%",
          scrub: true,
          invalidateOnRefresh: true,
        },
      }
    );
  }

  // 2. Lazy-load Interactive 3D Rings Showcase (desktop non-low-end only, per INTERACTIVE_3D_MODEL_GUIDE.md)
  if (ringsEl) {
    setupRings3D(ringsEl, perf.allowWebGL, perf.dprCap, perf.reducedMotion);
  }

  // 3. Shared IntersectionObserver for section reveals (transform + opacity via CSS class)
  const revealEls = document.querySelectorAll<HTMLElement>("[data-reveal]");
  if (perf.reducedMotion) {
    revealEls.forEach((el) => el.classList.add("is-revealed"));
  } else {
    const revealObs = new IntersectionObserver(
      (entries, observer) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    revealEls.forEach((el) => revealObs.observe(el));
  }

  // 4. Soft transform-only parallax on couple portrait images
  if (!perf.reducedMotion && perf.tier !== "low") {
    const parallaxImgs = document.querySelectorAll<HTMLElement>("[data-parallax]");
    parallaxImgs.forEach((img) => {
      const shift = Number(img.dataset.parallax || "16");
      gsap.fromTo(
        img,
        { yPercent: -shift * 0.25 },
        {
          yPercent: shift * 0.25,
          ease: "none",
          scrollTrigger: {
            trigger: img.closest("figure") || img,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        }
      );
    });
  }

  // 5. Client-side .ics calendar download
  setupIcsDownloads();

  // 6. Countdown timer (1 Hz text update, pauses when off-screen)
  if (countdownEl) {
    setupCountdown(countdownEl, perf.reducedMotion);
  }

  // 7. Gallery lightweight native <dialog> lightbox
  setupLightbox();

  // 8. RSVP WhatsApp link generator
  setupRsvpForm();

  // 9. Footer music toggle (lazy Web Audio on first tap) & Back-to-top
  setupFooterControls();
}

function setupRings3D(
  section: HTMLElement,
  allowWebGL: boolean,
  dprCap: number,
  reducedMotion: boolean
): void {
  const host = document.getElementById("rings-3d-host");
  if (!host || !allowWebGL || reducedMotion) return;

  let ctrl: Rings3DController | null = null;
  let loading = false;
  let latestScroll = 0.5;

  ScrollTrigger.create({
    trigger: section,
    start: "top bottom",
    end: "bottom top",
    scrub: true,
    onUpdate: (self) => {
      latestScroll = self.progress;
      ctrl?.setScrollProgress(latestScroll);
    },
  });

  // Freeze frameloop immediately when off-screen (0% GPU/CPU)
  const visObs = new IntersectionObserver(
    async ([entry]) => {
      if (entry.isIntersecting) {
        if (!ctrl && !loading) {
          loading = true;
          try {
            const { mountWeddingRings3D } = await import("./three-rings");
            ctrl = mountWeddingRings3D(host, dprCap);
            ctrl.setScrollProgress(latestScroll);
            host.classList.add("has-3d");
          } catch {
            // Keep graceful SVG fallback
          } finally {
            loading = false;
          }
        }
        ctrl?.setActive(true);
      } else {
        ctrl?.setActive(false);
      }
    },
    { rootMargin: "150px 0px" }
  );
  visObs.observe(section);

  // Dispose WebGL context completely if user scrolls far away (> 1.5 screens)
  const farObs = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting && ctrl) {
        ctrl.destroy();
        ctrl = null;
        host.classList.remove("has-3d");
      }
    },
    { rootMargin: "150% 0px" }
  );
  farObs.observe(section);
}

function toIcsUtc(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    d.getUTCFullYear() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    "T" +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    "Z"
  );
}

function escapeIcs(str: string): string {
  return str.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

function setupIcsDownloads(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-ics-btn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const title = btn.dataset.icsTitle || "Wedding Celebration";
      const location = btn.dataset.icsLocation || "";
      const desc = btn.dataset.icsDescription || "";
      const start = btn.dataset.icsStart || "";
      const end = btn.dataset.icsEnd || "";
      const id = btn.dataset.icsId || "event";

      const lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Wedding Invitation//EN",
        "CALSCALE:GREGORIAN",
        "BEGIN:VEVENT",
        `UID:${id}@wedding-invitation.local`,
        `DTSTAMP:${toIcsUtc(new Date().toISOString())}`,
        `DTSTART:${toIcsUtc(start)}`,
        `DTEND:${toIcsUtc(end)}`,
        `SUMMARY:${escapeIcs(title)}`,
        `LOCATION:${escapeIcs(location)}`,
        `DESCRIPTION:${escapeIcs(desc)}`,
        "END:VEVENT",
        "END:VCALENDAR",
      ].join("\r\n");

      const blob = new Blob([lines], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${id}.ics`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    });
  });
}

function setupCountdown(section: HTMLElement, reducedMotion: boolean): void {
  const targetMs = new Date(section.dataset.targetIso || "").getTime();
  const daysEl = section.querySelector<HTMLElement>('[data-cd="days"]');
  const hoursEl = section.querySelector<HTMLElement>('[data-cd="hours"]');
  const minsEl = section.querySelector<HTMLElement>('[data-cd="minutes"]');
  const secsEl = section.querySelector<HTMLElement>('[data-cd="seconds"]');
  if (!daysEl || !hoursEl || !minsEl || !secsEl || Number.isNaN(targetMs)) return;

  const setVal = (el: HTMLElement, next: string) => {
    if (el.textContent === next) return;
    el.textContent = next;
    if (!reducedMotion) {
      el.classList.remove("is-ticking");
      requestAnimationFrame(() => el.classList.add("is-ticking"));
    }
  };

  const render = () => {
    const diff = Math.max(0, targetMs - Date.now());
    const totalSec = Math.floor(diff / 1000);
    const d = Math.floor(totalSec / 86400);
    const h = Math.floor((totalSec % 86400) / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;

    setVal(daysEl, String(d).padStart(2, "0"));
    setVal(hoursEl, String(h).padStart(2, "0"));
    setVal(minsEl, String(m).padStart(2, "0"));
    setVal(secsEl, String(s).padStart(2, "0"));
  };

  let timer: number | null = null;
  const start = () => {
    if (timer !== null) return;
    render();
    timer = window.setInterval(render, 1000);
  };
  const stop = () => {
    if (timer === null) return;
    window.clearInterval(timer);
    timer = null;
  };

  render();
  const obs = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting && !document.hidden) start();
      else stop();
    },
    { threshold: 0.05 }
  );
  obs.observe(section);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
}

function setupLightbox(): void {
  const dialog = document.getElementById("gallery-lightbox") as HTMLDialogElement | null;
  const imgEl = document.getElementById("lightbox-img") as HTMLImageElement | null;
  const capEl = document.getElementById("lightbox-caption");
  const closeBtn = document.getElementById("lightbox-close");
  const prevBtn = document.getElementById("lightbox-prev");
  const nextBtn = document.getElementById("lightbox-next");
  const triggers = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-lightbox-open]"));
  if (!dialog || !imgEl || !capEl || triggers.length === 0) return;

  let currentIndex = 0;

  const showAt = (idx: number) => {
    currentIndex = (idx + triggers.length) % triggers.length;
    const btn = triggers[currentIndex];
    imgEl.src = btn.dataset.src || "";
    imgEl.alt = btn.dataset.alt || "";
    capEl.textContent = btn.dataset.caption || "";
  };

  triggers.forEach((btn, idx) => {
    btn.addEventListener("click", () => {
      showAt(idx);
      dialog.showModal();
    });
  });

  closeBtn?.addEventListener("click", () => dialog.close());
  prevBtn?.addEventListener("click", () => showAt(currentIndex - 1));
  nextBtn?.addEventListener("click", () => showAt(currentIndex + 1));

  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") showAt(currentIndex - 1);
    else if (e.key === "ArrowRight") showAt(currentIndex + 1);
  });
}

function setupRsvpForm(): void {
  const form = document.getElementById("rsvp-form") as HTMLFormElement | null;
  const errorEl = document.getElementById("rsvp-error");
  const previewEl = document.getElementById("rsvp-preview");
  const waLink = document.getElementById("rsvp-wa-link") as HTMLAnchorElement | null;
  if (!form) return;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const guests = String(data.get("guests") || "1");
    const attending = String(data.get("attending") || "yes");
    const note = String(data.get("message") || "").trim();

    if (!name) {
      if (errorEl) {
        errorEl.textContent = "Please enter your name before sending your RSVP.";
        errorEl.hidden = false;
      }
      form.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
      return;
    }

    if (errorEl) errorEl.hidden = true;

    const couple = form.dataset.couple || "the couple";
    const number = (form.dataset.waNumber || "").replace(/\D/g, "");
    const statusText =
      attending === "yes"
        ? `joyfully attending with ${guests} ${guests === "1" ? "guest" : "guests"}`
        : "unable to attend in person, sending warm blessings";

    const lines = [
      `Hello ${couple}!`,
      `RSVP from: ${name}`,
      `Status: ${statusText}`,
      note ? `Message: ${note}` : "",
    ].filter(Boolean);

    const url = `https://wa.me/${number}?text=${encodeURIComponent(lines.join("\n"))}`;

    if (waLink && previewEl) {
      waLink.href = url;
      previewEl.hidden = false;
    }

    window.open(url, "_blank", "noopener,noreferrer");
  });
}

function setupFooterControls(): void {
  const topBtn = document.getElementById("back-to-top");
  topBtn?.addEventListener("click", () => scrollToTarget(0));

  const musicBtn = document.getElementById("music-toggle");
  if (!musicBtn) return;

  let controller: { toggle: () => Promise<boolean> } | null = null;
  musicBtn.addEventListener("click", async () => {
    if (!controller) {
      const mod = await import("./ambient-music");
      controller = mod.createAmbientMusic();
    }
    const playing = await controller.toggle();
    musicBtn.setAttribute("aria-pressed", String(playing));
    musicBtn.textContent = playing ? "Music: On" : "Music: Off";
  });
}
