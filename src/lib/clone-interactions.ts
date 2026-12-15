import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import { WEDDING } from "../data/wedding";
import { detectPerfProfile } from "./perf";
import type { MusicBox3DController } from "./three-musicbox";

gsap.registerPlugin(ScrollTrigger);

export function initCloneInteractions(): void {
  const perf = detectPerfProfile();

  // 1. Sleep twinkling star fields whenever their parent section is off-screen
  const starSections = document.querySelectorAll<HTMLElement>(".star-field");
  const starObs = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        entry.target.classList.toggle("sleeping", !entry.isIntersecting);
      }
    },
    { rootMargin: "100px 0px" }
  );
  starSections.forEach((sf) => starObs.observe(sf));

  // 2. Letter Reveal: accessible summary aria-expanded sync
  const letterDetails = document.getElementById("letter-details") as HTMLDetailsElement | null;
  const letterSummary = letterDetails?.querySelector("summary");
  letterDetails?.addEventListener("toggle", () => {
    letterSummary?.setAttribute("aria-expanded", String(letterDetails.open));
  });

  // 3. The Wedding Calendar: toggle starred day 14 & download .ics
  const calendarPanel = document.getElementById("calendar");
  const dayBtn = document.getElementById("wedding-day-btn");
  const dayNote = document.getElementById("day-note");
  const icsBtn = document.getElementById("calendar-ics-btn");

  if (calendarPanel) {
    const calObs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          calendarPanel.classList.add("entered");
          calObs.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    calObs.observe(calendarPanel);
  }

  dayBtn?.addEventListener("click", () => {
    if (!dayNote) return;
    const isOpen = !dayNote.hidden;
    dayNote.hidden = isOpen;
    dayBtn.setAttribute("aria-expanded", String(!isOpen));
  });

  icsBtn?.addEventListener("click", () => {
    const toIcs = (iso: string) => {
      const d = new Date(iso);
      const p = (n: number) => String(n).padStart(2, "0");
      return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(
        d.getUTCHours()
      )}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
    };
    const body = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Wedding Invitation//EN",
      "BEGIN:VEVENT",
      "UID:wedding-day@invitation.local",
      `DTSTAMP:${toIcs(new Date().toISOString())}`,
      `DTSTART:${toIcs(WEDDING.date.startIso)}`,
      `DTEND:${toIcs(WEDDING.date.endIso)}`,
      `SUMMARY:${WEDDING.couple.partnerOne} & ${WEDDING.couple.partnerTwo} — Wedding`,
      `LOCATION:${WEDDING.venue.address}`,
      "DESCRIPTION:Join us to celebrate our wedding!",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([body], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "wedding.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  });

  // 4. The Dance Card: Paper Theatre parting curtains & 4-scene carousel
  const theatre = document.getElementById("paper-theatre");
  const openPlaybill = document.getElementById("open-playbill");
  const controls = document.getElementById("theatre-controls");
  const prevBtn = document.getElementById("scene-back");
  const nextBtn = document.getElementById("scene-next");
  const sceneCount = document.getElementById("scene-count");
  const setArt = document.getElementById("stage-set-art") as HTMLImageElement | null;
  const paperCouple = document.getElementById("paper-couple");
  const captions = Array.from(
    document.querySelectorAll<HTMLLIElement>("#scene-captions > li")
  );

  let sceneIdx = 0;
  const showScene = (idx: number) => {
    if (captions.length === 0) return;
    sceneIdx = (idx + captions.length) % captions.length;
    captions.forEach((li, i) => {
      li.hidden = i !== sceneIdx;
    });
    const active = captions[sceneIdx];
    if (setArt && active.dataset.art) {
      setArt.src = active.dataset.art;
    }
    if (paperCouple) {
      paperCouple.hidden = active.dataset.couple !== "true";
    }
    if (sceneCount) {
      sceneCount.textContent = `Scene ${sceneIdx + 1} of ${captions.length}`;
    }
  };

  openPlaybill?.addEventListener("click", () => {
    if (!theatre) return;
    theatre.dataset.open = "true";
    theatre.dataset.curtains = "open";
    openPlaybill.hidden = true;
    if (controls) controls.hidden = false;
    showScene(0);
  });

  prevBtn?.addEventListener("click", () => showScene(sceneIdx - 1));
  nextBtn?.addEventListener("click", () => showScene(sceneIdx + 1));

  // 5. The Fairy Atelier: dress sketch silk swatch tinting
  const silkPreview = document.getElementById("silk-preview");
  const silkName = document.getElementById("silk-name");
  document
    .querySelectorAll<HTMLInputElement>('input[name="silk"]')
    .forEach((radio) => {
      radio.addEventListener("change", () => {
        if (!radio.checked || !silkPreview) return;
        silkPreview.dataset.tone = radio.value;
        silkPreview.classList.add("texture-ready");
        if (silkName) {
          silkName.textContent = radio.dataset.label || radio.value;
        }
      });
    });

  // 6. Good to Know: lifting Glass Cloche FAQ
  const tableSetting = document.getElementById("table-setting");
  const answerCard = document.getElementById("cloche-answer");
  const qBtns = Array.from(document.querySelectorAll<HTMLButtonElement>(".cloche-q-btn"));

  qBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      qBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      if (answerCard) answerCard.textContent = btn.dataset.answer || "";
      if (tableSetting) {
        tableSetting.dataset.lifted = "true";
      }
    });
  });

  // 7. 3D Guest Book & WhatsApp RSVP
  setupGuestbook(perf.isTouch, perf.reducedMotion);

  // 8. Finale Interactive Three.js 3D Pearl Music Box & Waltzing Gold Rings + Controls
  setupFinale(perf.allowWebGL, perf.dprCap, perf.reducedMotion);
}

function setupGuestbook(isTouch: boolean, reducedMotion: boolean): void {
  const book = document.getElementById("guest-book");
  const signedPage = document.getElementById("signed-page");
  const inkName = document.getElementById("ink-name");
  const form = document.getElementById("guest-form") as HTMLFormElement | null;
  const entryFields = document.getElementById("entry-fields");
  const nameInput = document.getElementById("guest-name-input") as HTMLInputElement | null;
  const responseEl = document.getElementById("response");
  const editBtn = document.getElementById("edit-entry");
  const waFallback = document.getElementById("wa-fallback");
  const waLink = document.getElementById("wa-link") as HTMLAnchorElement | null;

  if (!form || !book) return;

  // Desktop cursor 3D book tilt using cached bounds + gsap.quickTo
  if (!isTouch && !reducedMotion) {
    let bx = 0;
    let by = 0;
    const ro = new ResizeObserver(() => {
      const r = book.getBoundingClientRect();
      bx = r.left + r.width * 0.5;
      by = r.top + r.height * 0.5;
    });
    ro.observe(book);

    const setTilt = gsap.quickTo(book, "--tilt", { duration: 0.35, ease: "power2.out", unit: "deg" });
    const setTurn = gsap.quickTo(book, "--turn", { duration: 0.35, ease: "power2.out", unit: "deg" });

    let inBook = false;
    const vis = new IntersectionObserver(([e]) => {
      inBook = e.isIntersecting;
    });
    vis.observe(book);

    window.addEventListener(
      "mousemove",
      (e) => {
        if (!inBook) return;
        const dx = Math.max(-1, Math.min(1, (e.clientX - bx) / 360));
        const dy = Math.max(-1, Math.min(1, (e.clientY - by) / 280));
        setTurn(dx * 5 - 1.5);
        setTilt(-dy * 4);
      },
      { passive: true }
    );
  }

  let writeTimer: number | undefined;
  const updateInk = (val: string) => {
    const clean = val.trim();
    if (inkName) inkName.textContent = clean || "Your name";
    if (signedPage) signedPage.classList.toggle("compact", clean.length > 18);
  };

  nameInput?.addEventListener("input", () => {
    updateInk(nameInput.value);
    book.classList.add("writing");
    window.clearTimeout(writeTimer);
    writeTimer = window.setTimeout(() => book.classList.remove("writing"), 360);
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const guestName = String(data.get("name") || "").trim();
    const att = String(data.get("attendance") || "yes");
    const notes = String(data.get("notes") || "").trim();

    if (!guestName) {
      nameInput?.focus();
      return;
    }

    updateInk(guestName);
    book.classList.remove("writing");
    book.classList.add("signing", "is-signed");
    window.setTimeout(() => book.classList.remove("signing"), 1200);

    try {
      localStorage.setItem(
        "wedding-rsvp",
        JSON.stringify({ name: guestName, attendance: att, notes })
      );
    } catch {}

    if (entryFields) entryFields.hidden = true;
    if (editBtn) editBtn.hidden = false;
    if (responseEl) {
      responseEl.textContent =
        att === "yes"
          ? `Thank you, ${guestName}. Your place is saved in our guest book.`
          : `Thank you for letting us know, ${guestName}. We will miss you.`;
    }

    const number = (form.dataset.waNumber || "").replace(/\D/g, "");
    const couple = form.dataset.couple || "Aarav & Anjali";
    const statusLine = att === "yes" ? "Joyfully accepts" : "Regretfully declines";
    const msg = [
      `Hello ${couple}!`,
      `Guest Book RSVP from: ${guestName}`,
      `Attendance: ${statusLine}`,
      notes ? `Dietary / Note: ${notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const waUrl = `https://wa.me/${number}?text=${encodeURIComponent(msg)}`;
    if (waLink && waFallback) {
      waLink.href = waUrl;
      waFallback.hidden = false;
    }
    window.open(waUrl, "_blank", "noopener,noreferrer");
  });

  editBtn?.addEventListener("click", () => {
    if (entryFields) entryFields.hidden = false;
    editBtn.hidden = true;
    nameInput?.focus();
  });
}

function setupFinale(
  allowWebGL: boolean,
  dprCap: number,
  reducedMotion: boolean
): void {
  const finale = document.getElementById("finale");
  const wrap = document.getElementById("music-box-wrap");
  const host3d = document.getElementById("music-box-3d");

  if (finale && wrap && host3d && allowWebGL && !reducedMotion) {
    let ctrl: MusicBox3DController | null = null;
    let loading = false;
    let latestScroll = 0.5;

    ScrollTrigger.create({
      trigger: finale,
      start: "top bottom",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        latestScroll = self.progress;
        ctrl?.setScrollProgress(latestScroll);
      },
    });

    const visObs = new IntersectionObserver(
      async ([entry]) => {
        if (entry.isIntersecting) {
          if (!ctrl && !loading) {
            loading = true;
            try {
              const { mountMusicBox3D } = await import("./three-musicbox");
              ctrl = mountMusicBox3D(host3d, dprCap);
              ctrl.setScrollProgress(latestScroll);
              wrap.classList.add("has-3d");
            } catch {
              // Keep 2.5D pearl music box fallback
            } finally {
              loading = false;
            }
          }
          ctrl?.setActive(true);
        } else {
          ctrl?.setActive(false);
        }
      },
      { rootMargin: "200px 0px" }
    );
    visObs.observe(finale);

    const farObs = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting && ctrl) {
          ctrl.destroy();
          ctrl = null;
          wrap.classList.remove("has-3d");
        }
      },
      { rootMargin: "150% 0px" }
    );
    farObs.observe(finale);
  }

  document.getElementById("replay")?.addEventListener("click", () => {
    window.dispatchEvent(new CustomEvent("wedding:replay"));
  });

  const musicBtn = document.getElementById("music-toggle");
  let audioCtrl: { toggle: () => Promise<boolean> } | null = null;
  musicBtn?.addEventListener("click", async () => {
    if (!audioCtrl) {
      const mod = await import("./ambient-music");
      audioCtrl = mod.createAmbientMusic();
    }
    const playing = await audioCtrl.toggle();
    musicBtn.setAttribute("aria-pressed", String(playing));
    musicBtn.textContent = playing ? "Music: On" : "Music: Off";
  });
}
