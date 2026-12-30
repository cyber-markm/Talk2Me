import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const androidDir = path.resolve(process.cwd(), "android");
const isDryRun = process.argv.includes("--dry-run");

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crcBuf]);
}

function sdfRoundedRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  const out = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inside = Math.min(Math.max(dx, dy), 0);
  return out + inside - r;
}

function sdfCapsule(px, py, x1, y1, x2, y2, r) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq)) : 0;
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy)) - r;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function blend(dst, r, g, b, a) {
  dst[0] = dst[0] * (1 - a) + r * a;
  dst[1] = dst[1] * (1 - a) + g * a;
  dst[2] = dst[2] * (1 - a) + b * a;
  dst[3] = 255;
}

function renderIconPng(size, mode) {
  // mode: "square" | "round" | "foreground"
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const scaleFactor = mode === "foreground" ? 0.66 : 1.0;
  const s = (size * scaleFactor) / 512;
  const offset = (size - 512 * s) / 2;

  const bars = [
    [136, 224, 288],
    [196, 168, 344],
    [256, 124, 388],
    [316, 176, 336],
    [376, 224, 288],
  ];

  for (let y = 0; y < size; y++) {
    const rowOff = y * (size * 4 + 1);
    raw[rowOff] = 0;
    for (let x = 0; x < size; x++) {
      const col =
        mode === "foreground"
          ? [0, 0, 0, 0]
          : mode === "round"
            ? [0, 0, 0, 0]
            : [11, 22, 44, 255];

      const px = (x + 0.5 - offset) / s;
      const py = (y + 0.5 - offset) / s;

      if (mode === "round") {
        const dist = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) - size / 2;
        const a = clamp01(0.5 - dist);
        if (a > 0) {
          col[0] = 11;
          col[1] = 22;
          col[2] = 44;
          col[3] = Math.round(a * 255);
        }
      }

      if (mode === "square") {
        const bd = Math.abs(sdfRoundedRect(px, py, 256, 256, 236, 236, 98)) - 3;
        const bA = clamp01(0.5 - bd * s) * 0.42;
        if (bA > 0) blend(col, 216, 190, 130, bA);
      } else if (mode === "round" && col[3] > 0) {
        const ring =
          Math.abs(Math.hypot(px - 256, py - 256) - 224) - 3;
        const bA = clamp01(0.5 - ring * s) * 0.42;
        if (bA > 0) blend(col, 216, 190, 130, bA);
      }

      let barMin = 1e9;
      for (const [bx, y1, y2] of bars) {
        const d = sdfCapsule(px, py, bx, y1, bx, y2, 17);
        if (d < barMin) barMin = d;
      }
      const wA = clamp01(0.5 - barMin * s);
      if (wA > 0) {
        if (mode === "foreground") {
          col[0] = 216;
          col[1] = 190;
          col[2] = 130;
          col[3] = Math.round(wA * 255);
        } else if (col[3] > 0) {
          blend(col, 216, 190, 130, wA);
        }
      }

      const off = rowOff + 1 + x * 4;
      raw[off] = Math.round(col[0]);
      raw[off + 1] = Math.round(col[1]);
      raw[off + 2] = Math.round(col[2]);
      raw[off + 3] = Math.round(col[3]);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

if (isDryRun) {
  const sample = renderIconPng(48, "square");
  console.log(
    `[configure-android] dry-run ok: sample PNG ${sample.length} bytes`
  );
  process.exit(0);
}

if (!fs.existsSync(androidDir)) {
  console.error("[configure-android] Missing ./android directory.");
  process.exit(1);
}

// 1. Patch AndroidManifest.xml with mic, camera, audio & wake-lock permissions
const manifestPath = path.join(
  androidDir,
  "app",
  "src",
  "main",
  "AndroidManifest.xml"
);
let manifest = fs.readFileSync(manifestPath, "utf8");

const permissionsBlock = [
  '    <uses-permission android:name="android.permission.INTERNET" />',
  '    <uses-permission android:name="android.permission.RECORD_AUDIO" />',
  '    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
  '    <uses-permission android:name="android.permission.CAMERA" />',
  '    <uses-permission android:name="android.permission.WAKE_LOCK" />',
  '    <uses-feature android:name="android.hardware.microphone" android:required="false" />',
  '    <uses-feature android:name="android.hardware.camera" android:required="false" />',
];

const missingEntries = permissionsBlock.filter(
  (line) => !manifest.includes(line.trim())
);
if (missingEntries.length > 0) {
  manifest = manifest.replace(
    "</manifest>",
    `\n${missingEntries.join("\n")}\n</manifest>`
  );
  fs.writeFileSync(manifestPath, manifest, "utf8");
  console.log(
    `[configure-android] Added ${missingEntries.length} Android permissions/features`
  );
}

// 2. Update brand colors to Midnight Navy (no white flash on launch)
const valuesDir = path.join(androidDir, "app", "src", "main", "res", "values");
fs.mkdirSync(valuesDir, { recursive: true });

const colorsPath = path.join(valuesDir, "colors.xml");
fs.writeFileSync(
  colorsPath,
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#0B162C</color>
    <color name="colorPrimaryDark">#050914</color>
    <color name="colorAccent">#D8BE82</color>
    <color name="ic_launcher_background">#0B162C</color>
</resources>
`,
  "utf8"
);

const bgDrawablePath = path.join(valuesDir, "ic_launcher_background.xml");
if (fs.existsSync(bgDrawablePath)) {
  fs.writeFileSync(
    bgDrawablePath,
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#0B162C</color>
</resources>
`,
    "utf8"
  );
}

// 3. Generate Midnight Navy + Champagne Gold mipmap launcher icons
const densities = [
  { folder: "mipmap-mdpi", launcher: 48, foreground: 108 },
  { folder: "mipmap-hdpi", launcher: 72, foreground: 162 },
  { folder: "mipmap-xhdpi", launcher: 96, foreground: 216 },
  { folder: "mipmap-xxhdpi", launcher: 144, foreground: 324 },
  { folder: "mipmap-xxxhdpi", launcher: 192, foreground: 432 },
];

for (const d of densities) {
  const dir = path.join(androidDir, "app", "src", "main", "res", d.folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, "ic_launcher.png"),
    renderIconPng(d.launcher, "square")
  );
  fs.writeFileSync(
    path.join(dir, "ic_launcher_round.png"),
    renderIconPng(d.launcher, "round")
  );
  fs.writeFileSync(
    path.join(dir, "ic_launcher_foreground.png"),
    renderIconPng(d.foreground, "foreground")
  );
}

console.log("[configure-android] Generated Midnight Navy & Champagne Gold icons");
