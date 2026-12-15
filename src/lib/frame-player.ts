import type { LoadedFrameSet } from "./frame-loader";
import { detectPerfProfile, restoreQuality, stepQualityDown, type PerfTier } from "./perf";

interface FramePlayerOptions {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  frames: LoadedFrameSet;
  isTouch: boolean;
  dprCap: number;
}

/**
 * Reusable 2D Canvas scroll-scrubbed frame player.
 * - Maintains a sliding window of ~16–20 decoded ImageBitmaps off the main thread.
 * - Limits concurrent decode jobs to 2 to avoid main-thread/CPU spikes on weak phones.
 * - Closes bitmaps outside the window and when the hero scrolls >1 screen away.
 * - Redraws ONLY when target/rendered frame changes (zero idle RAF loop).
 */
export class FramePlayer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private stage: HTMLElement;
  private frames: LoadedFrameSet;
  private isTouch: boolean;
  private dprCap: number;

  private bitmaps = new Map<number, ImageBitmap>();
  private decoding = new Set<number>();
  private decodeQueue: number[] = [];
  private activeDecodes = 0;
  private readonly maxConcurrentDecodes = 2;

  private targetProgress = 0;
  private currentFloatIndex = 0;
  private lastDrawnIndex = -1;
  private scrollDir: 1 | -1 = 1;

  private isSleeping = false;
  private rafId: number | null = null;
  private destroyed = false;

  // Cached layout metrics (updated only via ResizeObserver, never in scroll)
  private drawRect = { sx: 0, sy: 0, sw: 1, sh: 1, dx: 0, dy: 0, dw: 1, dh: 1 };
  private resizeObserver: ResizeObserver;

  // Adaptive quality tracking for late decode frames
  private initialTier: PerfTier;
  private lateFrameStreak = 0;
  private steppedDown = false;
  private postStepLateStreak = 0;

  constructor(opts: FramePlayerOptions) {
    this.canvas = opts.canvas;
    const ctx = opts.canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("2D canvas context unavailable");
    this.ctx = ctx;
    this.stage = opts.stage;
    this.frames = opts.frames;
    this.isTouch = opts.isTouch;
    this.dprCap = opts.dprCap;
    this.initialTier = detectPerfProfile().tier;

    this.resizeObserver = new ResizeObserver(() => this.measureAndResize());
    this.resizeObserver.observe(this.stage);
    this.measureAndResize();
  }

  /**
   * Decodes and paints frame 0 before the loading overlay dismisses,
   * then warms the nearby forward window.
   */
  public async ready(): Promise<void> {
    if (this.frames.frameCount === 0) return;
    await this.decodeOne(0);
    if (!this.destroyed && !this.isSleeping) {
      this.drawNearest(0);
      this.updateWindow(0);
    }
  }

  public setDprCap(dprCap: number): void {
    if (this.dprCap === dprCap) return;
    this.dprCap = dprCap;
    this.measureAndResize();
    this.lastDrawnIndex = -1;
    this.drawNearest(Math.round(this.currentFloatIndex));
  }

  public swapFrameSet(frames: LoadedFrameSet): void {
    this.releaseAllBitmaps();
    this.frames = frames;
    this.lastDrawnIndex = -1;
    this.measureAndResize();
    const idx = Math.min(
      Math.max(0, Math.round(this.targetProgress * (frames.frameCount - 1))),
      Math.max(0, frames.frameCount - 1)
    );
    this.currentFloatIndex = idx;
    void this.decodeOne(idx).then(() => {
      if (!this.destroyed && !this.isSleeping) {
        this.drawNearest(idx);
        this.updateWindow(idx);
      }
    });
  }

  public setProgress(progress: number): void {
    if (this.destroyed || this.frames.frameCount === 0) return;
    const clamped = Math.min(1, Math.max(0, progress));
    if (clamped !== this.targetProgress) {
      this.scrollDir = clamped >= this.targetProgress ? 1 : -1;
      this.targetProgress = clamped;
    }

    const maxIdx = this.frames.frameCount - 1;
    const targetIdx = clamped * maxIdx;

    if (!this.isTouch) {
      this.currentFloatIndex = targetIdx;
      const rounded = Math.round(targetIdx);
      this.updateWindow(rounded);
      if (rounded !== this.lastDrawnIndex && !this.isSleeping) {
        this.drawNearest(rounded);
      }
      return;
    }

    if (!this.isSleeping && this.rafId === null) {
      this.rafId = requestAnimationFrame(this.glideTick);
    }
  }

  private glideTick = (): void => {
    this.rafId = null;
    if (this.destroyed || this.isSleeping || this.frames.frameCount === 0) return;

    const maxIdx = this.frames.frameCount - 1;
    const targetIdx = this.targetProgress * maxIdx;
    const diff = targetIdx - this.currentFloatIndex;

    if (Math.abs(diff) < 0.08) {
      this.currentFloatIndex = targetIdx;
    } else {
      this.currentFloatIndex += diff * 0.28;
      this.rafId = requestAnimationFrame(this.glideTick);
    }

    const rounded = Math.round(this.currentFloatIndex);
    this.updateWindow(rounded);
    if (rounded !== this.lastDrawnIndex) {
      this.drawNearest(rounded);
    }
  };

  /**
   * Pause decoding/drawing and release decoded bitmaps when > ~1 screen away.
   */
  public setSleeping(sleep: boolean): void {
    if (this.isSleeping === sleep) return;
    this.isSleeping = sleep;
    if (sleep) {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.releaseAllBitmaps();
      this.lastDrawnIndex = -1;
    } else {
      const idx = Math.round(this.currentFloatIndex);
      this.updateWindow(idx);
      this.drawNearest(idx);
    }
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver.disconnect();
    this.releaseAllBitmaps();
  }

  private measureAndResize(): void {
    const rect = this.stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, this.dprCap);

    const cw = Math.max(1, Math.round(w * dpr));
    const ch = Math.max(1, Math.round(h * dpr));
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }

    const srcW = this.frames.meta.width || 1280;
    const srcH = this.frames.meta.height || 720;
    const srcRatio = srcW / srcH;
    const dstRatio = cw / ch;

    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;

    if (dstRatio > srcRatio) {
      sh = srcW / dstRatio;
      sy = (srcH - sh) * 0.5;
    } else {
      sw = srcH * dstRatio;
      sx = (srcW - sw) * 0.5;
    }

    this.drawRect = { sx, sy, sw, sh, dx: 0, dy: 0, dw: cw, dh: ch };
    this.lastDrawnIndex = -1;
    if (!this.isSleeping) {
      this.drawNearest(Math.round(this.currentFloatIndex));
    }
  }

  private updateWindow(centerIdx: number): void {
    if (this.isSleeping || this.frames.frameCount === 0) return;

    const maxIdx = this.frames.frameCount - 1;
    const ahead = this.isTouch ? 10 : 14;
    const behind = this.isTouch ? 4 : 6;
    const minKeep = Math.max(0, centerIdx - (this.scrollDir === 1 ? behind : ahead));
    const maxKeep = Math.min(maxIdx, centerIdx + (this.scrollDir === 1 ? ahead : behind));

    for (const [idx, bmp] of this.bitmaps.entries()) {
      if (idx < minKeep || idx > maxKeep) {
        bmp.close();
        this.bitmaps.delete(idx);
      }
    }

    const order: number[] = [centerIdx];
    const span = Math.max(ahead, behind);
    for (let offset = 1; offset <= span; offset++) {
      const forward = centerIdx + offset * this.scrollDir;
      const backward = centerIdx - offset * this.scrollDir;
      if (forward >= minKeep && forward <= maxKeep) order.push(forward);
      if (backward >= minKeep && backward <= maxKeep) order.push(backward);
    }

    // Prioritize new target window at the front of the decode queue
    this.decodeQueue = order.filter(
      (idx) => !this.bitmaps.has(idx) && !this.decoding.has(idx)
    );
    this.pumpDecodeQueue();
  }

  private pumpDecodeQueue(): void {
    while (
      this.activeDecodes < this.maxConcurrentDecodes &&
      this.decodeQueue.length > 0 &&
      !this.destroyed &&
      !this.isSleeping
    ) {
      const idx = this.decodeQueue.shift()!;
      if (this.bitmaps.has(idx) || this.decoding.has(idx)) continue;
      this.activeDecodes++;
      void this.decodeOne(idx).finally(() => {
        this.activeDecodes--;
        this.pumpDecodeQueue();
      });
    }
  }

  private async decodeOne(idx: number): Promise<void> {
    if (this.destroyed || this.isSleeping) return;
    const blob = this.frames.blobs[idx];
    if (!blob) return;

    this.decoding.add(idx);
    const t0 = performance.now();
    try {
      const bmp = await createImageBitmap(blob);
      const decodeMs = performance.now() - t0;

      if (this.destroyed || this.isSleeping) {
        bmp.close();
        return;
      }

      if (decodeMs > 28) {
        if (!this.steppedDown) {
          this.lateFrameStreak++;
          if (this.lateFrameStreak >= 6) {
            this.steppedDown = stepQualityDown();
            this.lateFrameStreak = 0;
          }
        } else {
          this.postStepLateStreak++;
          if (this.postStepLateStreak >= 6) {
            restoreQuality(this.initialTier);
            this.steppedDown = false;
            this.postStepLateStreak = 0;
          }
        }
      } else {
        this.lateFrameStreak = 0;
        this.postStepLateStreak = 0;
      }

      this.bitmaps.set(idx, bmp);

      const currentRounded = Math.round(this.currentFloatIndex);
      if (Math.abs(idx - currentRounded) <= 2 && this.lastDrawnIndex !== currentRounded) {
        this.drawNearest(currentRounded);
      }
    } catch {
      // Ignore transient decode aborts
    } finally {
      this.decoding.delete(idx);
    }
  }

  private drawNearest(desiredIdx: number): void {
    if (this.bitmaps.size === 0 || this.isSleeping) return;

    let chosenIdx = desiredIdx;
    let bmp = this.bitmaps.get(desiredIdx);

    if (!bmp) {
      let bestDist = Infinity;
      for (const [idx, candidate] of this.bitmaps.entries()) {
        const d = Math.abs(idx - desiredIdx);
        if (d < bestDist) {
          bestDist = d;
          chosenIdx = idx;
          bmp = candidate;
        }
      }
    }

    if (!bmp) return;
    const { sx, sy, sw, sh, dx, dy, dw, dh } = this.drawRect;
    this.ctx.drawImage(bmp, sx, sy, sw, sh, dx, dy, dw, dh);
    this.lastDrawnIndex = chosenIdx;
  }

  private releaseAllBitmaps(): void {
    this.decodeQueue = [];
    for (const bmp of this.bitmaps.values()) {
      bmp.close();
    }
    this.bitmaps.clear();
    this.decoding.clear();
  }
}
