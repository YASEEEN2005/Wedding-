import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import sharp from "sharp";

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, "public");
const ORIGINALS_DIR = path.join(ROOT, "_originals");
const FRAMES_OUT = path.join(PUBLIC_DIR, "frames");

const DESKTOP_BUDGET_BYTES = 12 * 1024 * 1024; // 12 MB
const MOBILE_BUDGET_BYTES = 6 * 1024 * 1024; // 6 MB
const MOBILE_MAX_FILE_BYTES = 98 * 1024; // Strictly < 100 KB per mobile frame

function findFfmpeg() {
  const candidates = [
    "ffmpeg",
    "C:\\Program Files\\KMPlayer 64X\\LAVFilters64\\ffmpeg.exe",
    "C:\\ffmpeg\\bin\\ffmpeg.exe",
  ];
  for (const cmd of candidates) {
    try {
      execFileSync(cmd, ["-version"], { stdio: "ignore" });
      return cmd;
    } catch {
      // try next
    }
  }
  throw new Error("ffmpeg executable not found. Install ffmpeg or add it to PATH.");
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function cleanDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

function naturalSort(files) {
  return [...files].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
  );
}

function moveAllToOriginals(srcDir, origDir) {
  if (!fs.existsSync(srcDir)) return;
  ensureDir(origDir);
  for (const entry of fs.readdirSync(srcDir)) {
    const srcPath = path.join(srcDir, entry);
    const destPath = path.join(origDir, entry);
    if (fs.statSync(srcPath).isFile()) {
      if (!fs.existsSync(destPath)) {
        fs.renameSync(srcPath, destPath);
      } else {
        fs.unlinkSync(srcPath);
      }
    }
  }
  // Remove empty source directory so public/ stays clean
  try {
    if (fs.readdirSync(srcDir).length === 0) {
      fs.rmdirSync(srcDir);
    }
  } catch {
    // ignore
  }
}

function prepareDesktopPngs() {
  const pubDesktop = path.join(PUBLIC_DIR, "desktop");
  const origDesktop = path.join(ORIGINALS_DIR, "desktop");
  const rawFramesDir = path.join(ORIGINALS_DIR, "desktop_frames");

  // Move any files in public/desktop to _originals/desktop
  moveAllToOriginals(pubDesktop, origDesktop);

  // If raw PNGs already extracted in _originals/desktop_frames, reuse them
  if (fs.existsSync(rawFramesDir)) {
    const existing = naturalSort(
      fs.readdirSync(rawFramesDir).filter((f) => /\.(png|jpg|jpeg)$/i.test(f))
    );
    if (existing.length > 0) {
      return existing.map((f) => path.join(rawFramesDir, f));
    }
  }

  // Otherwise check for PNGs or MP4 in _originals/desktop
  if (!fs.existsSync(origDesktop)) {
    throw new Error("No desktop source assets found in public/desktop or _originals/desktop");
  }

  const origFiles = naturalSort(fs.readdirSync(origDesktop));
  const pngs = origFiles.filter((f) => /\.(png|jpg|jpeg)$/i.test(f));
  if (pngs.length > 0) {
    return pngs.map((f) => path.join(origDesktop, f));
  }

  const video = origFiles.find((f) => /\.(mp4|mov|webm|mkv)$/i.test(f));
  if (!video) {
    throw new Error("No video or image frames found for desktop");
  }

  const ffmpeg = findFfmpeg();
  cleanDir(rawFramesDir);
  const videoPath = path.join(origDesktop, video);
  console.log(`Extracting frames from desktop video: ${video}...`);
  execFileSync(
    ffmpeg,
    ["-y", "-i", videoPath, "-vsync", "0", path.join(rawFramesDir, "frame_%04d.png")],
    { stdio: "inherit" }
  );

  const extracted = naturalSort(
    fs.readdirSync(rawFramesDir).filter((f) => /\.png$/i.test(f))
  );
  if (extracted.length === 0) {
    throw new Error("ffmpeg extracted 0 frames from desktop video");
  }
  return extracted.map((f) => path.join(rawFramesDir, f));
}

function prepareMobilePngs() {
  const pubMobile = path.join(PUBLIC_DIR, "mobile");
  const origMobile = path.join(ORIGINALS_DIR, "mobile");
  moveAllToOriginals(pubMobile, origMobile);

  if (!fs.existsSync(origMobile)) {
    throw new Error("No mobile source assets found in public/mobile or _originals/mobile");
  }
  const files = naturalSort(
    fs.readdirSync(origMobile).filter((f) => /\.(png|jpg|jpeg)$/i.test(f))
  );
  if (files.length === 0) {
    throw new Error("No mobile image frames found");
  }
  return files.map((f) => path.join(origMobile, f));
}

async function makePlaceholder(firstFramePath, maxWidth) {
  const buf = await sharp(firstFramePath)
    .resize({ width: Math.min(36, maxWidth), withoutEnlargement: true })
    .blur(1.2)
    .webp({ quality: 38, effort: 6 })
    .toBuffer();
  return `data:image/webp;base64,${buf.toString("base64")}`;
}

async function encodeSet({
  name,
  sourceFiles,
  outDir,
  maxWidth,
  budgetBytes,
  maxPerFileBytes = Infinity,
  initialQuality = 74,
}) {
  const qualityCandidates = [initialQuality, 68, 62, 56];
  const stepCandidates = [1, 2, 3];

  for (const step of stepCandidates) {
    const sampled = sourceFiles.filter((_, idx) => idx % step === 0);

    for (const quality of qualityCandidates) {
      cleanDir(outDir);
      let totalBytes = 0;
      let maxFileBytes = 0;
      let outW = 0;
      let outH = 0;

      for (let i = 0; i < sampled.length; i++) {
        const outName = `f${String(i + 1).padStart(4, "0")}.webp`;
        const outPath = path.join(outDir, outName);

        let q = quality;
        let buf = await sharp(sampled[i])
          .resize({ width: maxWidth, withoutEnlargement: true })
          .webp({ quality: q, effort: 4 })
          .toBuffer({ resolveWithObject: true });

        // Enforce strict per-file ceiling (e.g., < 100 KB on mobile)
        while (buf.data.length > maxPerFileBytes && q > 36) {
          q -= 6;
          buf = await sharp(sampled[i])
            .resize({ width: maxWidth, withoutEnlargement: true })
            .webp({ quality: q, effort: 5 })
            .toBuffer({ resolveWithObject: true });
        }

        fs.writeFileSync(outPath, buf.data);
        totalBytes += buf.data.length;
        if (buf.data.length > maxFileBytes) maxFileBytes = buf.data.length;
        if (i === 0) {
          outW = buf.info.width;
          outH = buf.info.height;
        }
      }

      const mb = (totalBytes / (1024 * 1024)).toFixed(2);
      const maxKb = (maxFileBytes / 1024).toFixed(1);
      console.log(
        `[${name}] step=${step} q=${quality}: ${sampled.length} frames, ${mb} MB total, max frame ${maxKb} KB (${outW}x${outH})`
      );

      if (totalBytes <= budgetBytes && maxFileBytes <= maxPerFileBytes) {
        const placeholder = await makePlaceholder(sampled[0], maxWidth);
        return {
          count: sampled.length,
          width: outW,
          height: outH,
          ext: "webp",
          step,
          placeholder,
          totalBytes,
          maxFileBytes,
        };
      }
    }
  }

  throw new Error(`Could not satisfy budget for ${name}`);
}

async function main() {
  ensureDir(FRAMES_OUT);

  const desktopSources = prepareDesktopPngs();
  const mobileSources = prepareMobilePngs();

  console.log(
    `Source counts -> desktop: ${desktopSources.length}, mobile: ${mobileSources.length}`
  );

  const desktopMeta = await encodeSet({
    name: "desktop",
    sourceFiles: desktopSources,
    outDir: path.join(FRAMES_OUT, "desktop"),
    maxWidth: 1600,
    budgetBytes: DESKTOP_BUDGET_BYTES,
    initialQuality: 74,
  });

  const mobileMeta = await encodeSet({
    name: "mobile",
    sourceFiles: mobileSources,
    outDir: path.join(FRAMES_OUT, "mobile"),
    maxWidth: 720,
    budgetBytes: MOBILE_BUDGET_BYTES,
    maxPerFileBytes: MOBILE_MAX_FILE_BYTES,
    initialQuality: 74,
  });

  const manifest = {
    desktop: {
      count: desktopMeta.count,
      width: desktopMeta.width,
      height: desktopMeta.height,
      ext: desktopMeta.ext,
      step: desktopMeta.step,
      placeholder: desktopMeta.placeholder,
    },
    mobile: {
      count: mobileMeta.count,
      width: mobileMeta.width,
      height: mobileMeta.height,
      ext: mobileMeta.ext,
      step: mobileMeta.step,
      placeholder: mobileMeta.placeholder,
    },
  };

  fs.writeFileSync(
    path.join(FRAMES_OUT, "manifest.json"),
    JSON.stringify(manifest, null, 2)
  );
  console.log("Wrote public/frames/manifest.json successfully.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
