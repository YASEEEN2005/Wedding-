import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import sharp from "sharp";

const ROOT = process.cwd();
const FFMPEG = "C:\\Program Files\\KMPlayer 64X\\LAVFilters64\\ffmpeg.exe";
const SRC_4K = path.join(ROOT, "public", "VID-20261215-WA0016.mp4");
const OUT_DIR = path.join(ROOT, "public", "video");
const MASK_PATH = path.join(ROOT, "_originals", "feathered_mask_616x1080.png");

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(path.dirname(MASK_PATH), { recursive: true });

// 1. Create smooth horizontal feathered alpha mask (616x1080) so portrait center melts into landscape wings
async function createFeatheredMask() {
  const w = 616;
  const h = 1080;
  const feather = 64;
  const row = Buffer.alloc(w);
  for (let x = 0; x < w; x++) {
    let t = 1;
    if (x < feather) t = x / feather;
    else if (x >= w - feather) t = (w - 1 - x) / feather;
    // Smoothstep curve for invisible transition seam
    const smooth = t * t * (3 - 2 * t);
    row[x] = Math.round(smooth * 255);
  }
  const buf = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) {
    row.copy(buf, y * w);
  }
  await sharp(buf, { raw: { width: w, height: h, channels: 1 } })
    .png()
    .toFile(MASK_PATH);
}

await createFeatheredMask();

// 2. Build crisp web-ready Mobile Portrait MP4 (1080x1896 @ 30fps, faststart)
const mobileOut = path.join(OUT_DIR, "hero-mobile.mp4");
console.log("Encoding public/video/hero-mobile.mp4 (1080x1896)...");
execFileSync(
  FFMPEG,
  [
    "-y",
    "-i",
    SRC_4K,
    "-vf",
    "fps=30,scale=1080:1896:flags=lanczos",
    "-c:v",
    "libx264",
    "-profile:v",
    "high",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "22",
    "-preset",
    "medium",
    "-movflags",
    "+faststart",
    "-an",
    mobileOut,
  ],
  { stdio: "inherit" }
);

// 3. Build crisp web-ready Desktop 16:9 Landscape MP4 (1920x1080 @ 30fps, feathered wing extension)
const desktopOut = path.join(OUT_DIR, "hero-desktop.mp4");
console.log("Encoding public/video/hero-desktop.mp4 (1920x1080 feathered landscape)...");
execFileSync(
  FFMPEG,
  [
    "-y",
    "-i",
    SRC_4K,
    "-loop",
    "1",
    "-i",
    MASK_PATH,
    "-filter_complex",
    "[0:v]fps=30,split=2[a][b];" +
      "[a]scale=1920:-2:flags=bilinear,crop=1920:1080:(iw-1920)/2:(ih-1080)/2,gblur=sigma=34,eq=brightness=-0.12:saturation=0.88[bg];" +
      "[b]scale=616:1080:flags=lanczos,format=rgba[fg_rgba];" +
      "[1:v]format=gray[mask];" +
      "[fg_rgba][mask]alphamerge[fg_soft];" +
      "[bg][fg_soft]overlay=(W-w)/2:0:shortest=1,format=yuv420p[v]",
    "-map",
    "[v]",
    "-c:v",
    "libx264",
    "-profile:v",
    "high",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "22",
    "-preset",
    "medium",
    "-movflags",
    "+faststart",
    "-an",
    desktopOut,
  ],
  { stdio: "inherit" }
);

// 4. Extract crisp first-frame WebP posters for instant paint before video finishes buffering
const tmpMobPng = path.join(ROOT, "_originals", "poster_mob.png");
const tmpDeskPng = path.join(ROOT, "_originals", "poster_desk.png");
execFileSync(FFMPEG, ["-y", "-i", mobileOut, "-vframes", "1", tmpMobPng], { stdio: "ignore" });
execFileSync(FFMPEG, ["-y", "-i", desktopOut, "-vframes", "1", tmpDeskPng], { stdio: "ignore" });

await sharp(tmpMobPng)
  .resize({ width: 540 })
  .webp({ quality: 72 })
  .toFile(path.join(OUT_DIR, "hero-poster-mobile.webp"));

await sharp(tmpDeskPng)
  .resize({ width: 960 })
  .webp({ quality: 74 })
  .toFile(path.join(OUT_DIR, "hero-poster-desktop.webp"));

fs.rmSync(tmpMobPng, { force: true });
fs.rmSync(tmpDeskPng, { force: true });

for (const f of ["hero-mobile.mp4", "hero-desktop.mp4", "hero-poster-mobile.webp", "hero-poster-desktop.webp"]) {
  const s = fs.statSync(path.join(OUT_DIR, f)).size;
  console.log(`${f}: ${(s / (1024 * 1024)).toFixed(2)} MB (${(s / 1024).toFixed(0)} KB)`);
}
