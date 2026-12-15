import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const ARTIFACT_DIR =
  "C:\\Users\\HP\\.gemini\\antigravity\\brain\\620a3771-4746-4bc6-b92b-7c9a045485da";
const OUT = path.join(ROOT, "public", "assets");
fs.mkdirSync(OUT, { recursive: true });

function findArtifact(prefix) {
  const files = fs
    .readdirSync(ARTIFACT_DIR)
    .filter((f) => f.startsWith(prefix) && /\.(jpg|jpeg|png|webp)$/i.test(f))
    .sort()
    .reverse();
  if (!files.length) throw new Error(`Missing artifact for prefix: ${prefix}`);
  return path.join(ARTIFACT_DIR, files[0]);
}

async function convertPhoto(srcPath, outName, width, height, maxBytes = 95 * 1024) {
  let q = 80;
  let buf = await sharp(srcPath)
    .resize({ width, height, fit: height ? "cover" : "inside", withoutEnlargement: true })
    .webp({ quality: q, effort: 5 })
    .toBuffer();
  while (buf.length > maxBytes && q > 45) {
    q -= 6;
    buf = await sharp(srcPath)
      .resize({ width, height, fit: height ? "cover" : "inside", withoutEnlargement: true })
      .webp({ quality: q, effort: 5 })
      .toBuffer();
  }
  fs.writeFileSync(path.join(OUT, outName), buf);
  console.log(`${outName}: ${(buf.length / 1024).toFixed(1)} KB`);
}

async function renderSvgWebp(svgString, outName, width, height, quality = 86) {
  const buf = await sharp(Buffer.from(svgString))
    .resize(width, height)
    .webp({ quality, alphaQuality: 95, effort: 5 })
    .toBuffer();
  fs.writeFileSync(path.join(OUT, outName), buf);
  console.log(`${outName}: ${(buf.length / 1024).toFixed(1)} KB`);
}

async function main() {
  // 1. Convert generated editorial plates
  await convertPhoto(findArtifact("ref_silk_"), "silk.webp", 1440, 810, 85 * 1024);
  await convertPhoto(findArtifact("ref_keepsake_tray_"), "keepsake-tray.webp", 900, 900, 95 * 1024);
  await convertPhoto(findArtifact("ref_box_lid_"), "box.webp", 640, 853, 85 * 1024);
  await convertPhoto(findArtifact("ref_moonlit_garden_"), "moonlit-garden.webp", 1200, 675, 95 * 1024);
  await convertPhoto(findArtifact("ref_gown_sketch_"), "gown-sketch.webp", 720, 720, 75 * 1024);
  await convertPhoto(findArtifact("ref_cloche_tray_"), "cloche-tray.webp", 800, 800, 90 * 1024);
  await convertPhoto(findArtifact("ref_guestbook_"), "guestbook.webp", 880, 642, 85 * 1024);
  await convertPhoto(findArtifact("ref_stage_arrival_"), "stage-arrival.webp", 720, 720, 85 * 1024);
  await convertPhoto(findArtifact("ref_letterpress_"), "letterpress.webp", 840, 630, 75 * 1024);

  // Additional evening stage scenes from existing generated plates (0 extra data)
  await convertPhoto(findArtifact("gallery_2_"), "stage-ceremony.webp", 720, 720, 80 * 1024);
  await convertPhoto(findArtifact("gallery_6_"), "stage-dinner.webp", 720, 720, 85 * 1024);
  await convertPhoto(findArtifact("gallery_1_"), "stage-dance.webp", 720, 720, 85 * 1024);

  // 2. Crisp transparent vector-rendered WebP overlays
  // 2a. Twinkling 4-point wishing star
  await renderSvgWebp(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 116">
      <defs>
        <radialGradient id="g" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fffdf4"/>
          <stop offset="45%" stop-color="#f7dfae" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="#e3b66f" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="40" cy="58" r="30" fill="url(#g)" opacity="0.5"/>
      <path d="M40 4 L46 49 L76 58 L46 67 L40 112 L34 67 L4 58 L34 49 Z" fill="#fff8e8"/>
    </svg>`,
    "wishing-star.webp",
    80,
    116
  );

  // 2b. Antique gold monogram wax seal ("A & A")
  await renderSvgWebp(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220">
      <defs>
        <radialGradient id="wax" cx="36%" cy="32%" r="68%">
          <stop offset="0%" stop-color="#f6e0ae"/>
          <stop offset="48%" stop-color="#d1a256"/>
          <stop offset="85%" stop-color="#9e7130"/>
          <stop offset="100%" stop-color="#7c5620"/>
        </radialGradient>
        <radialGradient id="innerWax" cx="42%" cy="38%" r="62%">
          <stop offset="0%" stop-color="#edd092"/>
          <stop offset="70%" stop-color="#bf8e42"/>
          <stop offset="100%" stop-color="#8b6024"/>
        </radialGradient>
      </defs>
      <path d="M110 12 C132 10 156 19 175 34 C196 51 207 79 208 108 C209 138 197 166 177 185 C158 202 132 210 105 208 C79 206 54 196 36 176 C18 156 11 128 14 100 C17 72 30 46 53 30 C72 17 91 14 110 12 Z" fill="url(#wax)"/>
      <circle cx="110" cy="110" r="76" fill="url(#innerWax)" stroke="#f8e6be" stroke-width="2" stroke-opacity="0.65"/>
      <circle cx="110" cy="110" r="68" fill="none" stroke="#754f1c" stroke-width="1.5" stroke-opacity="0.5"/>
      <text x="110" y="122" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="44" fill="#5b3b12" opacity="0.9">A&amp;A</text>
      <text x="109" y="120.5" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="44" fill="#faecc6" opacity="0.78">A&amp;A</text>
      <path d="M110 34 L112 42 L118 44 L112 46 L110 54 L108 46 L102 44 L108 42 Z" fill="#faecc6" opacity="0.8"/>
    </svg>`,
    "monogram-seal.webp",
    220,
    220
  );

  // 2c. Pearl accent dot
  await renderSvgWebp(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <radialGradient id="p" cx="35%" cy="32%" r="65%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="50%" stop-color="#f7f0f5"/>
          <stop offset="88%" stop-color="#d8cddc"/>
          <stop offset="100%" stop-color="#b5a6be"/>
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="24" fill="url(#p)"/>
    </svg>`,
    "pearl.webp",
    64,
    64
  );

  // 2d. Arched almanac calendar card with crescent moon & lilac floral border
  await renderSvgWebp(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 800">
      <defs>
        <linearGradient id="cardBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fdf9f1"/>
          <stop offset="100%" stop-color="#f4ebdc"/>
        </linearGradient>
        <linearGradient id="goldTrim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#caa368"/>
          <stop offset="50%" stop-color="#f2d79c"/>
          <stop offset="100%" stop-color="#9e7438"/>
        </linearGradient>
      </defs>
      <!-- Scalloped / arched almanac card shape -->
      <path d="M24,132 Q320,-34 616,132 L616,748 Q616,784 580,784 L60,784 Q24,784 24,748 Z" fill="url(#cardBg)" stroke="url(#goldTrim)" stroke-width="3"/>
      <path d="M40,142 Q320,-12 600,142 L600,740 Q600,768 572,768 L68,768 Q40,768 40,740 Z" fill="none" stroke="#c7a56e" stroke-width="1.2" stroke-dasharray="3 5" opacity="0.75"/>
      <!-- Crescent moon & stars at top arch -->
      <path d="M320,44 A26,26 0 1,0 344,74 A20,20 0 1,1 320,44 Z" fill="url(#goldTrim)"/>
      <path d="M320,50 L322,57 L328,59 L322,61 L320,68 L318,61 L312,59 L318,57 Z" fill="#a87e3c"/>
      <path d="M204,78 L206,86 L214,88 L206,90 L204,98 L202,90 L194,88 L202,86 Z" fill="#c7a05e"/>
      <path d="M436,78 L438,86 L446,88 L438,90 L436,98 L434,90 L426,88 L434,86 Z" fill="#c7a05e"/>
      <!-- Corner floral & botanical flourishes -->
      <g stroke="#b99257" stroke-width="1.4" fill="none" opacity="0.72">
        <path d="M48,176 C68,130 112,102 158,96"/>
        <path d="M592,176 C572,130 528,102 482,96"/>
        <path d="M52,650 C58,720 98,754 176,758"/>
        <path d="M588,650 C582,720 542,754 464,758"/>
      </g>
      <g fill="#b5a3cf" opacity="0.78">
        <circle cx="72" cy="706" r="8"/><circle cx="88" cy="722" r="7"/><circle cx="106" cy="738" r="6"/>
        <circle cx="568" cy="706" r="8"/><circle cx="552" cy="722" r="7"/><circle cx="534" cy="738" r="6"/>
        <circle cx="82" cy="144" r="6"/><circle cx="558" cy="144" r="6"/>
      </g>
      <g fill="#ffffff" opacity="0.9">
        <circle cx="96" cy="744" r="4"/><circle cx="544" cy="744" r="4"/>
      </g>
      <path d="M320,744 L323,753 L332,756 L323,759 L320,768 L317,759 L308,756 L317,753 Z" fill="#b99257"/>
    </svg>`,
    "star-almanac.webp",
    640,
    800
  );

  // 2e. Pleated silk theatre curtain texture
  await renderSvgWebp(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600">
      <defs>
        <linearGradient id="fold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#5d3f5a"/>
          <stop offset="8%" stop-color="#b88ba9"/>
          <stop offset="16%" stop-color="#6b4b67"/>
          <stop offset="25%" stop-color="#cfa6bf"/>
          <stop offset="34%" stop-color="#5a3d58"/>
          <stop offset="44%" stop-color="#c395b2"/>
          <stop offset="53%" stop-color="#684965"/>
          <stop offset="63%" stop-color="#d8b2c9"/>
          <stop offset="72%" stop-color="#5a3c57"/>
          <stop offset="82%" stop-color="#bf92af"/>
          <stop offset="91%" stop-color="#6e4e6a"/>
          <stop offset="100%" stop-color="#4e334c"/>
        </linearGradient>
        <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2a1a2e" stop-opacity="0.4"/>
          <stop offset="30%" stop-color="#fff4f9" stop-opacity="0.16"/>
          <stop offset="80%" stop-color="#25172a" stop-opacity="0.25"/>
          <stop offset="100%" stop-color="#191020" stop-opacity="0.5"/>
        </linearGradient>
      </defs>
      <rect width="400" height="600" fill="url(#fold)"/>
      <rect width="400" height="600" fill="url(#sheen)"/>
      <line x1="397" y1="0" x2="397" y2="600" stroke="#e4c287" stroke-width="3" opacity="0.55"/>
    </svg>`,
    "silk-curtain.webp",
    400,
    600
  );

  // 2f. Ornate gilded theatre proscenium arch overlay (transparent center)
  await renderSvgWebp(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 620">
      <defs>
        <linearGradient id="archGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f7e8c9"/>
          <stop offset="50%" stop-color="#c59c5b"/>
          <stop offset="100%" stop-color="#f2dab0"/>
        </linearGradient>
        <linearGradient id="frameIvory" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#efe3d6"/>
          <stop offset="100%" stop-color="#d5c2b2"/>
        </linearGradient>
      </defs>
      <!-- Outer cream proscenium border with arched inner cutout -->
      <path fill-rule="evenodd" d="M0,0 H620 V620 H0 Z M52,140 Q310,16 568,140 V552 H52 Z" fill="url(#frameIvory)"/>
      <path d="M52,140 Q310,16 568,140 V552 H52 Z" fill="none" stroke="url(#archGold)" stroke-width="6"/>
      <path d="M34,128 Q310,-4 586,128 V570 H34 Z" fill="none" stroke="#a67c3b" stroke-width="2" opacity="0.7"/>
      <!-- Bottom stage apron with filigree -->
      <rect x="0" y="552" width="620" height="68" fill="url(#frameIvory)"/>
      <line x1="16" y1="564" x2="604" y2="564" stroke="url(#archGold)" stroke-width="2.5"/>
      <path d="M310,572 L315,586 L328,590 L315,594 L310,608 L305,594 L292,590 L305,586 Z" fill="#b78b46"/>
      <!-- Top corner scrollwork -->
      <circle cx="48" cy="48" r="14" fill="none" stroke="url(#archGold)" stroke-width="2.5"/>
      <circle cx="572" cy="48" r="14" fill="none" stroke="url(#archGold)" stroke-width="2.5"/>
    </svg>`,
    "theatre-arch.webp",
    620,
    620
  );

  // 2g. Translucent Glass Cloche Dome
  await renderSvgWebp(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 340">
      <defs>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="0.8">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.45"/>
          <stop offset="28%" stop-color="#eae3fa" stop-opacity="0.12"/>
          <stop offset="70%" stop-color="#c9c2e8" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0.38"/>
        </linearGradient>
        <radialGradient id="knob" cx="40%" cy="35%" r="60%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="55%" stop-color="#dfd7f2"/>
          <stop offset="100%" stop-color="#9b8eb8"/>
        </radialGradient>
      </defs>
      <!-- Crystal finial knob -->
      <circle cx="210" cy="26" r="16" fill="url(#knob)" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1.5"/>
      <ellipse cx="210" cy="46" rx="14" ry="5" fill="#e8e0f5" opacity="0.85"/>
      <!-- Glass dome body -->
      <path d="M36,294 C36,120 105,46 210,46 C315,46 384,120 384,294 C384,312 310,324 210,324 C110,324 36,312 36,294 Z" fill="url(#glass)" stroke="rgba(255,255,255,0.65)" stroke-width="2.5"/>
      <!-- Specular curved highlight streaks -->
      <path d="M68,274 C70,150 118,76 176,62" fill="none" stroke="rgba(255,255,255,0.62)" stroke-width="6" stroke-linecap="round"/>
      <path d="M90,268 C94,174 128,108 168,86" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="210" cy="296" rx="173" ry="25" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="2.5"/>
    </svg>`,
    "glass-dome.webp",
    420,
    340
  );

  // 2h. Delicate side lavender & white blossom floral sprig
  await renderSvgWebp(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 420">
      <g stroke="#6c806a" stroke-width="2.5" fill="none" stroke-linecap="round">
        <path d="M180,390 C130,310 110,220 96,90"/>
        <path d="M148,330 C105,295 72,265 48,225"/>
        <path d="M126,245 C154,210 176,178 192,140"/>
      </g>
      <g fill="#a384c8">
        <circle cx="96" cy="88" r="8"/><circle cx="102" cy="108" r="7"/><circle cx="90" cy="126" r="8"/>
        <circle cx="104" cy="144" r="7"/><circle cx="98" cy="166" r="7"/><circle cx="192" cy="140" r="7"/>
        <circle cx="182" cy="158" r="6"/><circle cx="172" cy="176" r="7"/>
      </g>
      <g fill="#f9f5fb" stroke="#d5cae4" stroke-width="1">
        <circle cx="54" cy="230" r="14"/><circle cx="72" cy="248" r="11"/><circle cx="122" cy="292" r="15"/>
        <circle cx="150" cy="316" r="13"/><circle cx="136" cy="342" r="11"/>
      </g>
      <g fill="#e7cf91">
        <circle cx="54" cy="230" r="3.5"/><circle cx="72" cy="248" r="3"/><circle cx="122" cy="292" r="4"/>
        <circle cx="150" cy="316" r="3.5"/>
      </g>
    </svg>`,
    "flowers.webp",
    240,
    420
  );

  // 2i. Embroidered silk ribbon bookmark tail
  await renderSvgWebp(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 300">
      <defs>
        <linearGradient id="rib" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#dfd5c9"/>
          <stop offset="45%" stop-color="#fbf7f1"/>
          <stop offset="100%" stop-color="#d7cabd"/>
        </linearGradient>
      </defs>
      <path d="M22,0 H98 V276 L60,236 L22,276 Z" fill="url(#rib)" stroke="#c7ad82" stroke-width="2"/>
      <path d="M30,8 V256 M90,8 V256" stroke="#c7ad82" stroke-width="1" stroke-dasharray="3 4" opacity="0.75"/>
    </svg>`,
    "embroidered-ribbon.webp",
    120,
    300
  );

  // 2j. Vintage feather quill with gold nib
  await renderSvgWebp(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 340">
      <defs>
        <linearGradient id="plume" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fffdf8"/>
          <stop offset="55%" stop-color="#ece2ee"/>
          <stop offset="100%" stop-color="#c9bacd"/>
        </linearGradient>
        <linearGradient id="nib" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f7e2aa"/>
          <stop offset="100%" stop-color="#9e7434"/>
        </linearGradient>
      </defs>
      <path d="M160,14 C112,24 68,84 44,174 C36,204 34,232 34,254 C54,232 86,202 108,162 C132,118 154,62 160,14 Z" fill="url(#plume)" stroke="#d7cbe0" stroke-width="1.2"/>
      <path d="M156,18 C118,88 74,186 24,316" fill="none" stroke="#c8b38f" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M26,304 L12,334 L34,312 Z" fill="url(#nib)"/>
    </svg>`,
    "feather-quill.webp",
    180,
    340
  );

  // 2k. Subtle warm paper grain tile
  await renderSvgWebp(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
      <rect width="240" height="240" fill="#fbf7ef"/>
      <circle cx="30" cy="40" r="1" fill="#e5d9c8" opacity="0.6"/>
      <circle cx="110" cy="95" r="1.2" fill="#e2d5c4" opacity="0.5"/>
      <circle cx="185" cy="52" r="1" fill="#e5d9c8" opacity="0.6"/>
      <circle cx="64" cy="175" r="1.2" fill="#e2d5c4" opacity="0.5"/>
      <circle cx="205" cy="195" r="1" fill="#e5d9c8" opacity="0.6"/>
    </svg>`,
    "paper-grain.webp",
    240,
    240
  );

  // 2l. 2.5D Pearl Music Box base & porcelain couple fallback for low-end/touch
  await renderSvgWebp(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 420">
      <defs>
        <linearGradient id="boxBody" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#c9bfd2"/>
          <stop offset="30%" stop-color="#faf5f0"/>
          <stop offset="65%" stop-color="#ece2eb"/>
          <stop offset="100%" stop-color="#a598b5"/>
        </linearGradient>
        <linearGradient id="goldRim" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#9e7434"/>
          <stop offset="50%" stop-color="#f5dea8"/>
          <stop offset="100%" stop-color="#8b6226"/>
        </linearGradient>
      </defs>
      <ellipse cx="210" cy="300" rx="145" ry="44" fill="url(#goldRim)"/>
      <path d="M68,266 V300 A142,42 0 0,0 352,300 V266 Z" fill="url(#boxBody)"/>
      <ellipse cx="210" cy="266" rx="142" ry="42" fill="#f7f0ea" stroke="url(#goldRim)" stroke-width="5"/>
      <ellipse cx="210" cy="264" rx="112" ry="30" fill="#dfd5e8" stroke="#c8a86b" stroke-width="2"/>
    </svg>`,
    "pearl-music-box.webp",
    420,
    420
  );

  // Convert ref_porcelain_waltz with border flood-fill alpha transparency so interior highlights stay intact
  const waltzPath = findArtifact("ref_porcelain_waltz_");
  const { data: rawData, info: rawInfo } = await sharp(waltzPath)
    .resize({ width: 320, height: 426, fit: "inside" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = rawInfo.width;
  const h = rawInfo.height;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const isBg = (idx) => {
    const o = idx * 4;
    const r = rawData[o], g = rawData[o + 1], b = rawData[o + 2];
    const min = Math.min(r, g, b);
    const max = Math.max(r, g, b);
    return min > 232 && max - min < 22;
  };
  const push = (x, y) => {
    const idx = y * w + x;
    if (!visited[idx] && isBg(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (head < tail) {
    const idx = queue[head++];
    rawData[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx / w) | 0;
    if (x > 0) push(x - 1, y);
    if (x + 1 < w) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y + 1 < h) push(x, y + 1);
  }
  // Soften 1px fringe around transparent boundary
  for (let i = 0; i < w * h; i++) {
    if (rawData[i * 4 + 3] === 0) continue;
    const x = i % w, y = (i / w) | 0;
    const nearZero =
      (x > 0 && rawData[(i - 1) * 4 + 3] === 0) ||
      (x + 1 < w && rawData[(i + 1) * 4 + 3] === 0) ||
      (y > 0 && rawData[(i - w) * 4 + 3] === 0) ||
      (y + 1 < h && rawData[(i + w) * 4 + 3] === 0);
    if (nearZero && rawData[i * 4] > 215 && rawData[i * 4 + 1] > 215 && rawData[i * 4 + 2] > 215) {
      rawData[i * 4 + 3] = 110;
    }
  }
  const waltzBuf = await sharp(rawData, { raw: { width: w, height: h, channels: 4 } })
    .webp({ quality: 84, alphaQuality: 92 })
    .toBuffer();
  fs.writeFileSync(path.join(OUT, "porcelain-waltz.webp"), waltzBuf);
  console.log(`porcelain-waltz.webp: ${(waltzBuf.length / 1024).toFixed(1)} KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
