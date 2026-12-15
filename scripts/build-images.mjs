import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "public", "images");
const ARTIFACT_DIR =
  "C:\\Users\\HP\\.gemini\\antigravity\\brain\\620a3771-4746-4bc6-b92b-7c9a045485da";
const LOCAL_GEN_DIR = path.join(ROOT, "_originals", "generated");

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(LOCAL_GEN_DIR, { recursive: true });

function findLatestImage(prefix) {
  const dirs = [LOCAL_GEN_DIR, ARTIFACT_DIR];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    const matches = fs
      .readdirSync(dir)
      .filter((f) => f.startsWith(prefix) && /\.(png|jpg|jpeg|webp)$/i.test(f))
      .sort()
      .reverse();
    if (matches.length > 0) {
      return path.join(dir, matches[0]);
    }
  }
  return null;
}

async function encodeCappedWebp(inputPath, width, height, maxBytes = 120 * 1024) {
  let q = 80;
  let buf = await sharp(inputPath)
    .resize({ width, height, fit: height ? "cover" : "inside", withoutEnlargement: true })
    .webp({ quality: q, effort: 5 })
    .toBuffer();

  while (buf.length > maxBytes && q > 42) {
    q -= 6;
    buf = await sharp(inputPath)
      .resize({ width, height, fit: height ? "cover" : "inside", withoutEnlargement: true })
      .webp({ quality: q, effort: 5 })
      .toBuffer();
  }
  return buf;
}

async function processResponsive(name, prefix) {
  const src = findLatestImage(prefix);
  if (!src) {
    throw new Error(`Missing generated image for ${name} (prefix=${prefix})`);
  }
  const b800 = await encodeCappedWebp(src, 800, undefined);
  const b400 = await encodeCappedWebp(src, 400, undefined, 70 * 1024);

  fs.writeFileSync(path.join(OUT_DIR, `${name}-800.webp`), b800);
  fs.writeFileSync(path.join(OUT_DIR, `${name}-400.webp`), b400);

  return b800.length + b400.length;
}

async function main() {
  const responsiveSpecs = [
    ["couple-aarav", "couple_aarav"],
    ["couple-anjali", "couple_anjali"],
    ["venue-map", "venue_map"],
    ["gallery-1", "gallery_1"],
    ["gallery-2", "gallery_2"],
    ["gallery-3", "gallery_3"],
    ["gallery-4", "gallery_4"],
    ["gallery-5", "gallery_5"],
    ["gallery-6", "gallery_6"],
  ];

  let totalBytes = 0;
  for (const [name, prefix] of responsiveSpecs) {
    const bytes = await processResponsive(name, prefix);
    totalBytes += bytes;
    console.log(`${name}: ${(bytes / 1024).toFixed(1)} KB (400w + 800w)`);
  }

  // OG Cover 1200x630
  const ogSrc = findLatestImage("og_cover");
  if (!ogSrc) throw new Error("Missing generated image for og_cover");
  const ogBuf = await encodeCappedWebp(ogSrc, 1200, 630, 120 * 1024);
  fs.writeFileSync(path.join(OUT_DIR, "og-cover.webp"), ogBuf);
  totalBytes += ogBuf.length;
  console.log(`og-cover.webp (1200x630): ${(ogBuf.length / 1024).toFixed(1)} KB`);

  // Apple touch icon 180x180 from favicon.svg
  const svgPath = path.join(ROOT, "public", "favicon.svg");
  await sharp(svgPath)
    .resize(180, 180)
    .png({ compressionLevel: 9 })
    .toFile(path.join(ROOT, "public", "apple-touch-icon.png"));
  console.log("apple-touch-icon.png (180x180) created.");

  console.log(`Total non-frame images: ${(totalBytes / (1024 * 1024)).toFixed(2)} MB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
