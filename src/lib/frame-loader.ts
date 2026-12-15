export type VariantKey = "desktop" | "mobile";

export interface VariantManifest {
  count: number;
  width: number;
  height: number;
  ext: string;
  step: number;
  placeholder: string;
}

export interface FramesManifest {
  desktop: VariantManifest;
  mobile: VariantManifest;
}

export interface LoadedFrameSet {
  variant: VariantKey;
  manifest: FramesManifest;
  meta: VariantManifest;
  blobs: Blob[];
  frameCount: number;
}

export function pickVariant(): VariantKey {
  const isPortrait =
    window.matchMedia("(orientation: portrait)").matches ||
    window.innerHeight > window.innerWidth * 1.05;
  return isPortrait ? "mobile" : "desktop";
}

export function frameUrl(variant: VariantKey, oneBasedIndex: number, ext: string): string {
  const num = String(oneBasedIndex).padStart(4, "0");
  return `/frames/${variant}/f${num}.${ext}`;
}

async function fetchWithRetry(url: string, retries = 2, signal?: AbortSignal): Promise<Blob> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { signal, cache: "force-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.blob();
    } catch (err) {
      lastErr = err;
      if (signal?.aborted) throw err;
    }
  }
  throw lastErr;
}

/**
 * Fetch every frame of the selected variant as compressed Blobs (never decoded bitmaps)
 * with concurrency=6, retry x2, nearest-frame fallback, and a 20s hard timeout.
 */
export async function loadHeroFrames(options: {
  manifest: FramesManifest;
  variant: VariantKey;
  frameStep: number;
  onProgress: (percent: number) => void;
  timeoutMs?: number;
}): Promise<LoadedFrameSet> {
  const { manifest, variant, frameStep, onProgress, timeoutMs = 20000 } = options;
  const meta = manifest[variant];

  // Build 1-based frame indices respecting adaptive / saveData / reduced-motion step
  const indices: number[] = [];
  for (let i = 1; i <= meta.count; i += Math.max(1, frameStep)) {
    indices.push(i);
  }
  // Ensure the final frame is always included so the film ends cleanly
  if (indices[indices.length - 1] !== meta.count) {
    indices.push(meta.count);
  }

  const total = indices.length;
  const results: Array<Blob | null> = new Array(total).fill(null);
  let completed = 0;
  let cursor = 0;
  let timedOut = false;

  const controller = new AbortController();
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const worker = async () => {
    while (!timedOut) {
      const slot = cursor++;
      if (slot >= total) return;
      const url = frameUrl(variant, indices[slot], meta.ext);
      try {
        results[slot] = await fetchWithRetry(url, 2, controller.signal);
      } catch {
        // Leave null; nearest-frame fallback below fills it cleanly
      }
      completed++;
      onProgress(Math.min(100, Math.round((completed / total) * 100)));
    }
  };

  const concurrency = Math.min(6, total);
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  window.clearTimeout(timer);

  // Fill any failed or timed-out slots with the nearest loaded Blob
  const blobs = fillMissingWithNearest(results);
  onProgress(100);

  return {
    variant,
    manifest,
    meta,
    blobs,
    frameCount: blobs.length,
  };
}

function fillMissingWithNearest(results: Array<Blob | null>): Blob[] {
  const validIndices: number[] = [];
  for (let i = 0; i < results.length; i++) {
    if (results[i]) validIndices.push(i);
  }
  if (validIndices.length === 0) {
    return [];
  }

  return results.map((item, idx) => {
    if (item) return item;
    // Find nearest valid frame index
    let best = validIndices[0];
    let bestDist = Math.abs(idx - best);
    for (let j = 1; j < validIndices.length; j++) {
      const dist = Math.abs(idx - validIndices[j]);
      if (dist < bestDist) {
        best = validIndices[j];
        bestDist = dist;
      }
    }
    return results[best]!;
  });
}
