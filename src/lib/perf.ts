export type PerfTier = "high" | "medium" | "low";

export interface PerfProfile {
  tier: PerfTier;
  isTouch: boolean;
  reducedMotion: boolean;
  saveData: boolean;
  dprCap: number;
  frameStep: number;
  particleFactor: number;
  allowWebGL: boolean;
}

interface NavigatorExt extends Navigator {
  deviceMemory?: number;
  connection?: {
    saveData?: boolean;
  };
}

let cachedProfile: PerfProfile | null = null;
const tierListeners = new Set<(profile: PerfProfile) => void>();

export function detectPerfProfile(): PerfProfile {
  if (cachedProfile) return cachedProfile;

  const nav = navigator as NavigatorExt;
  const isTouch =
    window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = Boolean(nav.connection?.saveData);
  const cores = nav.hardwareConcurrency ?? 8;
  const mem = nav.deviceMemory ?? 8;

  let tier: PerfTier = "high";
  if (reducedMotion || saveData || cores <= 4 || mem <= 4) {
    tier = "low";
  } else if (isTouch || cores <= 6) {
    tier = "medium";
  }

  cachedProfile = buildProfile(tier, isTouch, reducedMotion, saveData);
  return cachedProfile;
}

function buildProfile(
  tier: PerfTier,
  isTouch: boolean,
  reducedMotion: boolean,
  saveData: boolean
): PerfProfile {
  if (tier === "low") {
    return {
      tier,
      isTouch,
      reducedMotion,
      saveData,
      dprCap: 1.0,
      frameStep: 2, // Use every 2nd hero frame on low-end / saveData
      particleFactor: 0.45,
      allowWebGL: false,
    };
  }
  if (tier === "medium") {
    return {
      tier,
      isTouch,
      reducedMotion,
      saveData,
      dprCap: isTouch ? 1.25 : 1.5,
      frameStep: 1,
      particleFactor: 0.7,
      allowWebGL: !isTouch,
    };
  }
  return {
    tier,
    isTouch,
    reducedMotion,
    saveData,
    dprCap: isTouch ? 1.25 : 1.5,
    frameStep: 1,
    particleFactor: 1.0,
    allowWebGL: !isTouch,
  };
}

/**
 * Adaptive quality step-down / restore when measured frames arrive late.
 * Prevents jank on thermally throttled devices without permanently degrading
 * if dropping quality didn't help.
 */
export function stepQualityDown(): boolean {
  const current = detectPerfProfile();
  if (current.tier === "low") return false;
  const nextTier: PerfTier = current.tier === "high" ? "medium" : "low";
  cachedProfile = buildProfile(
    nextTier,
    current.isTouch,
    current.reducedMotion,
    current.saveData
  );
  tierListeners.forEach((fn) => fn(cachedProfile!));
  return true;
}

export function restoreQuality(targetTier: PerfTier): void {
  const current = detectPerfProfile();
  if (current.tier === targetTier) return;
  cachedProfile = buildProfile(
    targetTier,
    current.isTouch,
    current.reducedMotion,
    current.saveData
  );
  tierListeners.forEach((fn) => fn(cachedProfile!));
}

export function onPerfTierChange(cb: (profile: PerfProfile) => void): () => void {
  tierListeners.add(cb);
  return () => tierListeners.delete(cb);
}
