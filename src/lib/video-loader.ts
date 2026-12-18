export type VideoVariant = "mobile" | "desktop";

export function pickVideoVariant(): VideoVariant {
  const isPortrait =
    window.matchMedia("(orientation: portrait)").matches ||
    window.innerHeight > window.innerWidth * 1.05;
  return isPortrait ? "mobile" : "desktop";
}

export function getVideoPaths(variant: VideoVariant) {
  return {
    videoUrl:
      variant === "mobile"
        ? "/video/hero-mobile.mp4"
        : "/video/hero-desktop.mp4",
    posterUrl:
      variant === "mobile"
        ? "/video/hero-poster-mobile.webp"
        : "/video/hero-poster-desktop.webp",
  };
}

/**
 * Streams the hero MP4 video during the loading screen, reporting real
 * byte-level download percentage, and returns a zero-buffering Blob URL.
 * Falls back cleanly to direct URL on timeout or stream error.
 */
export async function preloadHeroVideo(options: {
  url: string;
  onProgress: (pct: number) => void;
  timeoutMs?: number;
}): Promise<{ src: string; isBlob: boolean }> {
  const { url, onProgress, timeoutMs = 20000 } = options;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, { signal: controller.signal, cache: "force-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const total = Number(res.headers.get("Content-Length") || "0");
    if (!res.body || !total) {
      const blob = await res.blob();
      window.clearTimeout(timer);
      onProgress(100);
      return { src: URL.createObjectURL(blob), isBlob: true };
    }

    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.byteLength;
        onProgress(Math.min(99, Math.round((received / total) * 100)));
      }
    }

    window.clearTimeout(timer);
    const blob = new Blob(chunks, { type: "video/mp4" });
    onProgress(100);
    return { src: URL.createObjectURL(blob), isBlob: true };
  } catch {
    window.clearTimeout(timer);
    onProgress(100);
    // Fallback to direct URL so the site never hangs on slow/interrupted connections
    return { src: url, isBlob: false };
  }
}
