import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const AUDIO_DIR = path.join(ROOT, "public", "audio");
const MANIFEST_PATH = path.join(ROOT, "src", "lib", "offline-audio-manifest.json");
const ENV_PATH = path.join(ROOT, ".env.local");

const TARGET_SAMPLE_RATE = 16000;
const MODELS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"];

const UPGRADE_CLIPS = [
  { id: "revert-back", text: "I'll follow up with you as soon as I have an update." },
  { id: "for-a-while", text: "Just a moment, please — I'll check that for you." },
  { id: "fill-up-form", text: "Please fill out the form when you get a chance." },
  { id: "same-concern", text: "I completely understand where you're coming from." },
  { id: "repeat-again", text: "Could you say that one more time, please?" },
  { id: "do-the-needful", text: "Could you take care of the next step when you can?" },
  { id: "note-on-that", text: "Got it, thanks for the heads-up!" },
  { id: "can-i-ask-question", text: "Quick question before we move on." },
  { id: "mute-unmute", text: "I think you're on mute!" },
  { id: "no-more-questions", text: "Nothing else from my side — thanks, everyone!" },
  { id: "open-close-lights", text: "Turn on the lights. Turn off the fan." },
  { id: "avail-promo", text: "I'd like to use the discount and take advantage of that offer." },
  { id: "where-do-you-stay", text: "Where do you live?" },
  { id: "take-dinner", text: "Have you had lunch yet?" },
  { id: "graduated-last", text: "I graduated in 2022." },
  { id: "coped-up", text: "I handled the pressure well and kept everything on track." },
  { id: "handle-stress", text: "I sometimes spend too long double-checking, so I use time limits to stay fast." },
  { id: "story-ending", text: "What I learned from that experience was how much early communication matters." },
];

const SHADOWING_CLIPS = [
  {
    id: "interview-intro",
    voice: "Sulafat",
    languageCode: "en-US",
    style: "warm, confident, natural American job candidate on a video interview",
    lines: [
      "Thanks so much for having me today — I'm really excited to learn more about this role.",
      "Over the past three years, I've been supporting international clients across email, chat, and live calls.",
      "What I enjoy most is turning a stressful issue into a calm, clear solution.",
      "I'd love to bring that same reliability and care to your team here.",
    ],
  },
  {
    id: "csr-escalation",
    voice: "Aoede",
    languageCode: "en-GB",
    style: "calm, reassuring, genuine Southern British customer support lead",
    lines: [
      "I'm really sorry about the delay — I completely understand how frustrating that must be.",
      "Just a moment while I pull up your order details and see what happened.",
      "Here's what I can do straight away: I'll send a replacement with express shipping at no cost.",
      "I'll also follow up by email later today just to make sure everything is sorted.",
    ],
  },
  {
    id: "remote-standup",
    voice: "Sulafat",
    languageCode: "en-US",
    style: "bright, clear, relaxed American remote teammate on a morning Zoom stand-up",
    lines: [
      "Morning, everyone! Here's a quick update from my side before we jump into blockers.",
      "Yesterday I wrapped up the client onboarding guide and shared the draft for review.",
      "Today I'm focusing on the feedback fixes and getting the final checklist ready for launch.",
      "No blockers on my end — I'll pass it over to the next person. Thanks!",
    ],
  },
];

const DRILL_DECKS = [
  {
    id: "p-vs-f",
    ttsStyleCue:
      "warm, encouraging, emotionally alive native English pronunciation coach, smiling tone with clear contrast between the popped P sound and airy F sound — never flat or robotic",
    words: ["pin", "fin", "pat", "fat", "cup", "cuff", "copy", "coffee", "past", "fast"],
    sentence: "Please pass the fresh coffee cup before five.",
  },
  {
    id: "b-vs-v",
    ttsStyleCue:
      "warm, encouraging, emotionally alive native English pronunciation coach, smiling tone with clear contrast between the closed-lip B sound and vibrating V sound — never flat or robotic",
    words: ["berry", "very", "boat", "vote", "best", "vest", "ban", "van", "base", "vase"],
    sentence: "We booked a very convenient van for the big event.",
  },
  {
    id: "th-sounds",
    ttsStyleCue:
      "warm, encouraging, emotionally alive native English pronunciation coach, gentle expressive delivery clearly articulating soft and voiced TH sounds versus S, T, and D — never flat or robotic",
    words: ["think", "sink", "three", "tree", "thank", "tank", "they", "day", "breathe", "breed"],
    sentence: "Thank you for thinking through these three things with me.",
  },
  {
    id: "short-long-vowels",
    ttsStyleCue:
      "warm, encouraging, emotionally alive native English pronunciation coach, lively natural inflection contrasting quick short vowels and stretched long vowels — never flat or robotic",
    words: ["live", "leave", "ship", "sheep", "sit", "seat", "full", "fool", "bit", "beat"],
    sentence: "Please take a seat — we leave in ten minutes to see the ship.",
  },
  {
    id: "word-endings",
    ttsStyleCue:
      "warm, encouraging, emotionally alive native English pronunciation coach, warm natural cadence clearly pronouncing final -ed, -t, and -s endings — never flat or robotic",
    words: ["work", "worked", "ask", "asked", "help", "helped", "guest", "guests", "cost", "costs"],
    sentence: "She asked the guests if the fixed costs worked for them.",
  },
];

const ACCENTS = [
  {
    id: "us",
    languageCode: "en-US",
    fallbackVoice: "Sulafat",
    previewLine:
      "Hey! Ready to practice some real American English? Just relax and chat with me like a friend.",
    previewStyle:
      "genuinely warm, upbeat, smiling, emotionally expressive American friend chatting naturally with dynamic pitch and rhythm — never flat, monotone, or robotic",
  },
  {
    id: "uk",
    languageCode: "en-GB",
    fallbackVoice: "Aoede",
    previewLine:
      "Hello there! Fancy a quick chat in natural British English? Take your time, no pressure at all.",
    previewStyle:
      "warm, friendly, lively, emotionally expressive Southern British speaker chatting directly to a friend with natural rise-and-fall intonation — never stiff, flat, or robotic",
  },
  {
    id: "au",
    languageCode: "en-AU",
    fallbackVoice: "Achird",
    previewLine:
      "Hey, how are you going? Let's have a relaxed Aussie chat — no worries if you make mistakes.",
    previewStyle:
      "genuinely friendly, relaxed, smiling, emotionally expressive Australian speaker chatting naturally with warm everyday inflection — never cartoonish, flat, or robotic",
  },
  {
    id: "ca",
    languageCode: "en-CA",
    fallbackVoice: "Callirrhoe",
    previewLine:
      "Hi there! Sounds great to practice together — let's keep things friendly, clear, and easygoing.",
    previewStyle:
      "genuinely warm, reassuring, smiling, emotionally expressive Canadian friend speaking naturally with lively cadence — never stiff, flat, or robotic",
  },
  {
    id: "neutral",
    languageCode: "en-US",
    fallbackVoice: "Fola",
    previewLine:
      "Hello! Let's practice clear, natural English you can use comfortably with anyone around the world.",
    previewStyle:
      "warm, encouraging, clear, emotionally expressive neutral international English speaker talking directly to a colleague — never robotic, flat, or monotone",
  },
];

function readApiKey() {
  if (process.env.GEMINI_API_KEY?.trim()) {
    return process.env.GEMINI_API_KEY.trim();
  }
  if (!fs.existsSync(ENV_PATH)) return "";
  const content = fs.readFileSync(ENV_PATH, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (!line.startsWith("GEMINI_API_KEY=")) continue;
    let val = line.slice("GEMINI_API_KEY=".length).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1).trim();
    }
    return val;
  }
  return "";
}

function fileReady(filePath) {
  try {
    const stat = fs.statSync(filePath);
    return stat.isFile() && stat.size > 1000;
  } catch {
    return false;
  }
}

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function parseWavPcm16(buffer) {
  if (buffer.length < 44) {
    throw new Error(`WAV buffer too small (${buffer.length} bytes)`);
  }
  const riff = buffer.toString("ascii", 0, 4);
  const wave = buffer.toString("ascii", 8, 12);
  if (riff !== "RIFF" || wave !== "WAVE") {
    throw new Error("Input audio is not a valid RIFF/WAVE file");
  }

  let offset = 12;
  let audioFormat = 1;
  let numChannels = 1;
  let sampleRate = 24000;
  let bitsPerSample = 16;
  let dataStart = -1;
  let dataLength = 0;

  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString("ascii", offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const chunkBody = offset + 8;

    if (chunkId === "fmt " && chunkSize >= 16 && chunkBody + 16 <= buffer.length) {
      audioFormat = buffer.readUInt16LE(chunkBody);
      numChannels = buffer.readUInt16LE(chunkBody + 2);
      sampleRate = buffer.readUInt32LE(chunkBody + 4);
      bitsPerSample = buffer.readUInt16LE(chunkBody + 14);
    } else if (chunkId === "data") {
      dataStart = chunkBody;
      dataLength = Math.min(chunkSize, buffer.length - chunkBody);
      break;
    }
    offset = chunkBody + chunkSize + (chunkSize % 2);
  }

  if (dataStart < 0 || dataLength <= 0) {
    throw new Error("WAV data chunk not found");
  }
  if (audioFormat !== 1 || bitsPerSample !== 16) {
    throw new Error(`Unsupported WAV format=${audioFormat} bits=${bitsPerSample}`);
  }

  const bytesPerFrame = numChannels * 2;
  const frameCount = Math.floor(dataLength / bytesPerFrame);
  const mono = new Int16Array(frameCount);

  for (let i = 0; i < frameCount; i++) {
    let sum = 0;
    const base = dataStart + i * bytesPerFrame;
    for (let ch = 0; ch < numChannels; ch++) {
      sum += buffer.readInt16LE(base + ch * 2);
    }
    mono[i] = Math.round(sum / numChannels);
  }

  return { sampleRate, samples: mono };
}

function trimSilence(samples, sampleRate, padMs = 60) {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
  }
  if (peak === 0) return samples;

  const threshold = Math.max(180, Math.round(peak * 0.015));
  let start = 0;
  while (start < samples.length && Math.abs(samples[start]) < threshold) {
    start++;
  }
  let end = samples.length - 1;
  while (end > start && Math.abs(samples[end]) < threshold) {
    end--;
  }

  const pad = Math.round((sampleRate * padMs) / 1000);
  start = Math.max(0, start - pad);
  end = Math.min(samples.length - 1, end + pad);
  return samples.slice(start, end + 1);
}

function downsample(samples, srcRate, dstRate) {
  if (srcRate <= dstRate) {
    return { sampleRate: srcRate, samples };
  }
  const ratio = srcRate / dstRate;
  const outLen = Math.max(1, Math.floor(samples.length / ratio));
  const out = new Int16Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const srcPos = i * ratio;
    const idx = Math.floor(srcPos);
    const frac = srcPos - idx;
    const s0 = samples[idx] ?? 0;
    const s1 = samples[Math.min(samples.length - 1, idx + 1)] ?? s0;
    out[i] = Math.round(s0 + (s1 - s0) * frac);
  }
  return { sampleRate: dstRate, samples: out };
}

function encodeWavPcm16(samples, sampleRate) {
  const dataBytes = samples.length * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < samples.length; i++) {
    buf.writeInt16LE(Math.max(-32768, Math.min(32767, samples[i])), 44 + i * 2);
  }
  return buf;
}

function writeCompactWav(filePath, rawBuffer) {
  const parsed = parseWavPcm16(rawBuffer);
  const trimmed = trimSilence(parsed.samples, parsed.sampleRate, 60);
  const resampled = downsample(trimmed, parsed.sampleRate, TARGET_SAMPLE_RATE);
  const out = encodeWavPcm16(resampled.samples, resampled.sampleRate);
  ensureDir(filePath);
  fs.writeFileSync(filePath, out);
  return out.length;
}

function splitBySilence(samples, sampleRate, expectedCount) {
  const winSize = Math.max(1, Math.round(sampleRate * 0.02)); // 20 ms
  const numWins = Math.floor(samples.length / winSize);
  const rms = new Float32Array(numWins);
  let maxRms = 0;

  for (let w = 0; w < numWins; w++) {
    let sumSq = 0;
    const base = w * winSize;
    for (let i = 0; i < winSize; i++) {
      const s = samples[base + i];
      sumSq += s * s;
    }
    const r = Math.sqrt(sumSq / winSize);
    rms[w] = r;
    if (r > maxRms) maxRms = r;
  }

  const ratios = [0.025, 0.035, 0.05, 0.018, 0.07, 0.012];
  const minGapsMs = [420, 320, 550, 260, 700, 220, 900];
  const minSpeechMs = 90;
  const padWins = Math.round(60 / 20); // 60 ms

  let closest = null;

  for (const ratio of ratios) {
    const threshold = Math.max(140, maxRms * ratio);
    for (const minGapMs of minGapsMs) {
      const minGapWins = Math.ceil(minGapMs / 20);
      const minSpeechWins = Math.ceil(minSpeechMs / 20);

      // Build initial speech runs
      const rawRuns = [];
      let inSpeech = false;
      let start = 0;
      for (let w = 0; w < numWins; w++) {
        if (rms[w] >= threshold) {
          if (!inSpeech) {
            inSpeech = true;
            start = w;
          }
        } else if (inSpeech) {
          rawRuns.push([start, w - 1]);
          inSpeech = false;
        }
      }
      if (inSpeech) rawRuns.push([start, numWins - 1]);

      // Merge runs separated by gaps shorter than minGapWins
      const merged = [];
      for (const run of rawRuns) {
        if (merged.length === 0) {
          merged.push([...run]);
        } else {
          const prev = merged[merged.length - 1];
          if (run[0] - prev[1] - 1 < minGapWins) {
            prev[1] = run[1];
          } else {
            merged.push([...run]);
          }
        }
      }

      // Drop tiny clicks/noise bursts
      const filtered = merged.filter((r) => r[1] - r[0] + 1 >= minSpeechWins);
      if (
        closest === null ||
        Math.abs(filtered.length - expectedCount) < Math.abs(closest - expectedCount)
      ) {
        closest = filtered.length;
      }

      if (filtered.length === expectedCount) {
        const slices = filtered.map((run, idx) => {
          const prevEnd = idx > 0 ? filtered[idx - 1][1] : 0;
          const nextStart =
            idx < filtered.length - 1 ? filtered[idx + 1][0] : numWins - 1;
          const midLeft = idx > 0 ? Math.floor((prevEnd + run[0]) / 2) : 0;
          const midRight =
            idx < filtered.length - 1
              ? Math.floor((run[1] + nextStart) / 2)
              : numWins - 1;

          const sWin = Math.max(midLeft, run[0] - padWins);
          const eWin = Math.min(midRight, run[1] + padWins);
          const sIdx = sWin * winSize;
          const eIdx = Math.min(samples.length, (eWin + 1) * winSize);
          return samples.slice(sIdx, eIdx);
        });
        return { slices, ratio, minGapMs };
      }
    }
  }

  return { slices: null, closest };
}

function splitSentencesBySilence(samples, sampleRate, expectedCount) {
  const winSize = Math.max(1, Math.round(sampleRate * 0.02)); // 20 ms
  const numWins = Math.floor(samples.length / winSize);
  const rms = new Float32Array(numWins);
  let maxRms = 0;

  for (let w = 0; w < numWins; w++) {
    let sumSq = 0;
    const base = w * winSize;
    for (let i = 0; i < winSize; i++) {
      const s = samples[base + i];
      sumSq += s * s;
    }
    const r = Math.sqrt(sumSq / winSize);
    rms[w] = r;
    if (r > maxRms) maxRms = r;
  }

  const ratios = [0.02, 0.03, 0.04, 0.015, 0.05];
  const minGapsMs = [1200, 1000, 850, 720, 600];
  const minSpeechMs = 450;
  const minSliceSamples = Math.round(sampleRate * 0.55);
  const padWins = Math.round(80 / 20); // 80 ms clean padding

  let closest = null;

  for (const ratio of ratios) {
    const threshold = Math.max(130, maxRms * ratio);
    for (const minGapMs of minGapsMs) {
      const minGapWins = Math.ceil(minGapMs / 20);
      const minSpeechWins = Math.ceil(minSpeechMs / 20);

      const rawRuns = [];
      let inSpeech = false;
      let start = 0;
      for (let w = 0; w < numWins; w++) {
        if (rms[w] >= threshold) {
          if (!inSpeech) {
            inSpeech = true;
            start = w;
          }
        } else if (inSpeech) {
          rawRuns.push([start, w - 1]);
          inSpeech = false;
        }
      }
      if (inSpeech) rawRuns.push([start, numWins - 1]);

      const merged = [];
      for (const run of rawRuns) {
        if (merged.length === 0) {
          merged.push([...run]);
        } else {
          const prev = merged[merged.length - 1];
          if (run[0] - prev[1] - 1 < minGapWins) {
            prev[1] = run[1];
          } else {
            merged.push([...run]);
          }
        }
      }

      const filtered = merged.filter((r) => r[1] - r[0] + 1 >= minSpeechWins);
      if (
        closest === null ||
        Math.abs(filtered.length - expectedCount) < Math.abs(closest - expectedCount)
      ) {
        closest = filtered.length;
      }

      if (filtered.length === expectedCount) {
        const slices = filtered.map((run, idx) => {
          const prevEnd = idx > 0 ? filtered[idx - 1][1] : 0;
          const nextStart =
            idx < filtered.length - 1 ? filtered[idx + 1][0] : numWins - 1;
          const midLeft = idx > 0 ? Math.floor((prevEnd + run[0]) / 2) : 0;
          const midRight =
            idx < filtered.length - 1
              ? Math.floor((run[1] + nextStart) / 2)
              : numWins - 1;

          const sWin = Math.max(midLeft, run[0] - padWins);
          const eWin = Math.min(midRight, run[1] + padWins);
          const sIdx = sWin * winSize;
          const eIdx = Math.min(samples.length, (eWin + 1) * winSize);
          return samples.slice(sIdx, eIdx);
        });

        const allValidLength = slices.every((s) => s.length >= minSliceSamples);
        if (allValidLength) {
          return { slices, ratio, minGapMs };
        }
      }
    }
  }

  return { slices: null, closest };
}

function buildManifest() {
  const manifest = {
    accents: {},
    drills: {},
    upgrades: {},
    shadowing: {},
    byAccent: {},
  };

  const accentsDir = path.join(AUDIO_DIR, "accents");
  if (fs.existsSync(accentsDir)) {
    for (const file of fs.readdirSync(accentsDir).sort()) {
      if (!file.endsWith(".wav")) continue;
      const full = path.join(accentsDir, file);
      if (fileReady(full)) {
        const id = file.slice(0, -4);
        manifest.accents[id] = `/audio/accents/${file}`;
      }
    }
  }

  const drillsDir = path.join(AUDIO_DIR, "drills");
  if (fs.existsSync(drillsDir)) {
    for (const deckId of fs.readdirSync(drillsDir).sort()) {
      const deckDir = path.join(drillsDir, deckId);
      if (!fs.statSync(deckDir).isDirectory()) continue;
      const entry = { words: {} };
      for (const file of fs.readdirSync(deckDir).sort()) {
        if (!file.endsWith(".wav")) continue;
        const full = path.join(deckDir, file);
        if (!fileReady(full)) continue;
        if (file === "sentence.wav") {
          entry.sentence = `/audio/drills/${deckId}/sentence.wav`;
        } else {
          entry.words[file.slice(0, -4)] = `/audio/drills/${deckId}/${file}`;
        }
      }
      if (entry.sentence || Object.keys(entry.words).length > 0) {
        manifest.drills[deckId] = entry;
      }
    }
  }

  const upgradesDir = path.join(AUDIO_DIR, "upgrades");
  if (fs.existsSync(upgradesDir)) {
    for (const file of fs.readdirSync(upgradesDir).sort()) {
      if (!file.endsWith(".wav")) continue;
      const full = path.join(upgradesDir, file);
      if (fileReady(full)) {
        manifest.upgrades[file.slice(0, -4)] = `/audio/upgrades/${file}`;
      }
    }
  }

  const shadowingDir = path.join(AUDIO_DIR, "shadowing");
  if (fs.existsSync(shadowingDir)) {
    for (const dialogueId of fs.readdirSync(shadowingDir).sort()) {
      const dDir = path.join(shadowingDir, dialogueId);
      if (!fs.statSync(dDir).isDirectory()) continue;
      const entry = {};
      for (const file of fs.readdirSync(dDir).sort()) {
        const match = /^line-(\d+)\.wav$/.exec(file);
        if (!match) continue;
        const full = path.join(dDir, file);
        if (fileReady(full)) {
          entry[match[1]] = `/audio/shadowing/${dialogueId}/${file}`;
        }
      }
      if (Object.keys(entry).length > 0) {
        manifest.shadowing[dialogueId] = entry;
      }
    }
  }

  const byAccentRoot = path.join(AUDIO_DIR, "by-accent");
  if (fs.existsSync(byAccentRoot)) {
    for (const accentId of fs.readdirSync(byAccentRoot).sort()) {
      const accentRoot = path.join(byAccentRoot, accentId);
      if (!fs.statSync(accentRoot).isDirectory()) continue;
      const pack = {};

      const aDrillsDir = path.join(accentRoot, "drills");
      if (fs.existsSync(aDrillsDir)) {
        const drillsObj = {};
        for (const deckId of fs.readdirSync(aDrillsDir).sort()) {
          const deckDir = path.join(aDrillsDir, deckId);
          if (!fs.statSync(deckDir).isDirectory()) continue;
          const entry = { words: {} };
          for (const file of fs.readdirSync(deckDir).sort()) {
            if (!file.endsWith(".wav")) continue;
            const full = path.join(deckDir, file);
            if (!fileReady(full)) continue;
            if (file === "sentence.wav") {
              entry.sentence = `/audio/by-accent/${accentId}/drills/${deckId}/sentence.wav`;
            } else {
              entry.words[file.slice(0, -4)] = `/audio/by-accent/${accentId}/drills/${deckId}/${file}`;
            }
          }
          if (entry.sentence || Object.keys(entry.words).length > 0) {
            drillsObj[deckId] = entry;
          }
        }
        if (Object.keys(drillsObj).length > 0) pack.drills = drillsObj;
      }

      const aUpgradesDir = path.join(accentRoot, "upgrades");
      if (fs.existsSync(aUpgradesDir)) {
        const upObj = {};
        for (const file of fs.readdirSync(aUpgradesDir).sort()) {
          if (!file.endsWith(".wav")) continue;
          const full = path.join(aUpgradesDir, file);
          if (fileReady(full)) {
            upObj[file.slice(0, -4)] = `/audio/by-accent/${accentId}/upgrades/${file}`;
          }
        }
        if (Object.keys(upObj).length > 0) pack.upgrades = upObj;
      }

      const aShadowDir = path.join(accentRoot, "shadowing");
      if (fs.existsSync(aShadowDir)) {
        const shObj = {};
        for (const dialogueId of fs.readdirSync(aShadowDir).sort()) {
          const dDir = path.join(aShadowDir, dialogueId);
          if (!fs.statSync(dDir).isDirectory()) continue;
          const entry = {};
          for (const file of fs.readdirSync(dDir).sort()) {
            const match = /^line-(\d+)\.wav$/.exec(file);
            if (!match) continue;
            const full = path.join(dDir, file);
            if (fileReady(full)) {
              entry[match[1]] = `/audio/by-accent/${accentId}/shadowing/${dialogueId}/${file}`;
            }
          }
          if (Object.keys(entry).length > 0) shObj[dialogueId] = entry;
        }
        if (Object.keys(shObj).length > 0) pack.shadowing = shObj;
      }

      if (Object.keys(pack).length > 0) {
        manifest.byAccent[accentId] = pack;
      }
    }
  }

  ensureDir(MANIFEST_PATH);
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return manifest;
}

function computeDirStats(dir) {
  let count = 0;
  let totalBytes = 0;
  if (!fs.existsSync(dir)) return { count, totalBytes };
  const stack = [dir];
  while (stack.length > 0) {
    const cur = stack.pop();
    for (const name of fs.readdirSync(cur)) {
      const full = path.join(cur, name);
      const st = fs.statSync(full);
      if (st.isDirectory()) stack.push(full);
      else if (name.endsWith(".wav")) {
        count++;
        totalBytes += st.size;
      }
    }
  }
  return { count, totalBytes };
}

async function main() {
  if (process.argv.includes("--manifest-only")) {
    buildManifest();
    console.log("Manifest rebuilt (--manifest-only).");
    return;
  }

  const apiKey = readApiKey();
  if (!apiKey) {
    console.warn("GEMINI_API_KEY not found in .env.local — rebuilding manifest only.");
    buildManifest();
    return;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion: "v1beta" },
  });

  const exhaustedModels = new Set();
  const callTimestamps = new Map();
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function paceForModel(model) {
    const now = Date.now();
    const recent = (callTimestamps.get(model) ?? []).filter(
      (ts) => now - ts < 62_000
    );
    if (recent.length >= 4) {
      const waitMs = Math.max(1000, recent[0] + 62_000 - now);
      console.log(`  [pace] waiting ${(waitMs / 1000).toFixed(0)}s for ${model} RPM window...`);
      await sleep(waitMs);
      const after = Date.now();
      callTimestamps.set(
        model,
        recent.filter((ts) => after - ts < 62_000)
      );
    } else {
      callTimestamps.set(model, recent);
    }
  }

  async function synthesize(text, style, voice, languageCode) {
    for (const model of MODELS) {
      if (exhaustedModels.has(model)) continue;
      for (let attempt = 0; attempt < 2; attempt++) {
        await paceForModel(model);
        const list = callTimestamps.get(model) ?? [];
        list.push(Date.now());
        callTimestamps.set(model, list);
        try {
          const interaction = await ai.interactions.create(
            {
              model,
              store: false,
              input: [
                {
                  type: "user_input",
                  content: [
                    {
                      type: "text",
                      text,
                      annotations: [
                        {
                          type: "speech_metadata",
                          style,
                        },
                      ],
                    },
                  ],
                },
              ],
              response_format: { type: "audio" },
              generation_config: {
                speech_config: [{ voice, language: languageCode }],
              },
              api_version: "v1beta",
            },
            { maxRetries: 0, timeout_ms: 30000 }
          );
          const audioData = interaction.output_audio?.data;
          if (!audioData) {
            throw new Error(`${model} returned empty audio`);
          }
          return { model, buffer: Buffer.from(audioData, "base64") };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          const lower = msg.toLowerCase();
          const is429 = msg.includes("429") || lower.includes("rate limit");
          const isDaily = lower.includes("per day");
          if (isDaily) {
            exhaustedModels.add(model);
            console.warn(`  [daily limit ${model}] exhausted for today.`);
            break;
          }
          if (is429 && attempt === 0) {
            console.warn(`  [rpm limit ${model}] waiting 62s and retrying once...`);
            await sleep(62_000);
            continue;
          }
          if (is429) {
            exhaustedModels.add(model);
          }
          console.warn(
            `  [skip ${model}] ${is429 ? "429 rate limit" : msg.slice(0, 140)}`
          );
          break;
        }
      }
    }
    return null;
  }

  let callsMade = 0;

  // 1. 5 Sound Drill Practice Sentences (1 call per deck)
  console.log("=== 1/3 Sound Drill Sentences ===");
  for (const deck of DRILL_DECKS) {
    const outPath = path.join(AUDIO_DIR, "drills", deck.id, "sentence.wav");
    if (fileReady(outPath)) {
      console.log(`  [cached] drills/${deck.id}/sentence.wav`);
      continue;
    }
    if (exhaustedModels.size >= MODELS.length) {
      console.log("  [stop] All TTS models exhausted.");
      break;
    }
    console.log(`  [gen] drills/${deck.id}/sentence.wav`);
    const result = await synthesize(
      deck.sentence,
      `warm, relaxed, natural American conversational tone; ${deck.ttsStyleCue}`,
      "Sulafat",
      "en-US"
    );
    callsMade++;
    if (result) {
      const bytes = writeCompactWav(outPath, result.buffer);
      console.log(`    saved (${result.model}, ${(bytes / 1024).toFixed(1)} KB)`);
    }
  }

  // 2. 50 Sound Drill Single Words (2 batches of 25 words)
  console.log("=== 2/3 Sound Drill Single Words ===");
  const allWordEntries = [];
  for (const deck of DRILL_DECKS) {
    for (const word of deck.words) {
      const outPath = path.join(
        AUDIO_DIR,
        "drills",
        deck.id,
        `${word.toLowerCase()}.wav`
      );
      if (!fileReady(outPath)) {
        allWordEntries.push({ deckId: deck.id, word: word.toLowerCase(), outPath });
      }
    }
  }

  if (allWordEntries.length === 0) {
    console.log("  [cached] All 50 single-word clips already exist.");
  } else {
    const batchSize = 25;
    for (let i = 0; i < allWordEntries.length; i += batchSize) {
      if (exhaustedModels.size >= MODELS.length) {
        console.log("  [stop] All TTS models exhausted.");
        break;
      }
      const batch = allWordEntries.slice(i, i + batchSize);
      const batchLabel = `batch ${Math.floor(i / batchSize) + 1} (${batch.length} words)`;
      const text = batch.map((e) => `${e.word}.`).join("\n\n...\n\n");
      const style =
        "warm, clear, natural American English pronunciation coach reading isolated vocabulary words. Pronounce each word once clearly and naturally, followed by a FULL 1.5 second silent pause before the next word. Do not say numbers or extra words.";
      console.log(`  [gen] ${batchLabel}: ${batch.map((b) => b.word).join(", ")}`);
      const result = await synthesize(text, style, "Sulafat", "en-US");
      callsMade++;
      if (!result) continue;

      const parsed = parseWavPcm16(result.buffer);
      const split = splitBySilence(parsed.samples, parsed.sampleRate, batch.length);
      if (!split.slices) {
        // Save debug WAV to scratch so we can inspect/re-split without wasting quota
        const scratchDir = path.join(ROOT, ".tmp-audio-batches");
        fs.mkdirSync(scratchDir, { recursive: true });
        const debugFile = path.join(scratchDir, `batch-${Math.floor(i / batchSize) + 1}.wav`);
        fs.writeFileSync(debugFile, result.buffer);
        console.warn(
          `    [split mismatch] expected ${batch.length} segments, closest was ${split.closest}. Saved raw batch to ${debugFile}`
        );
        continue;
      }

      let totalBatchBytes = 0;
      for (let j = 0; j < batch.length; j++) {
        const trimmed = trimSilence(split.slices[j], parsed.sampleRate, 60);
        const resampled = downsample(trimmed, parsed.sampleRate, TARGET_SAMPLE_RATE);
        const wav = encodeWavPcm16(resampled.samples, resampled.sampleRate);
        ensureDir(batch[j].outPath);
        fs.writeFileSync(batch[j].outPath, wav);
        totalBatchBytes += wav.length;
      }
      console.log(
        `    saved ${batch.length} words (${result.model}, ratio=${split.ratio}, gap=${split.minGapMs}ms, ${(totalBatchBytes / 1024).toFixed(1)} KB total)`
      );
    }
  }

  // 3. 5 Accent Previews (1 call per accent)
  console.log("=== 3/3 Accent Previews ===");
  for (const accent of ACCENTS) {
    const outPath = path.join(AUDIO_DIR, "accents", `${accent.id}.wav`);
    if (fileReady(outPath)) {
      console.log(`  [cached] accents/${accent.id}.wav`);
      continue;
    }
    if (exhaustedModels.size >= MODELS.length) {
      console.log("  [stop] All TTS models exhausted.");
      break;
    }
    console.log(`  [gen] accents/${accent.id}.wav`);
    const result = await synthesize(
      accent.previewLine,
      accent.previewStyle,
      accent.fallbackVoice,
      accent.languageCode
    );
    callsMade++;
    if (result) {
      const bytes = writeCompactWav(outPath, result.buffer);
      console.log(`    saved (${result.model}, ${(bytes / 1024).toFixed(1)} KB)`);
    }
  }

  // 4. 18 Native Upgrades (batched 4 sentences per call -> ~4 calls for 16 clips)
  console.log("=== 4/5 Native Upgrades ===");
  const missingUpgrades = UPGRADE_CLIPS.filter(
    (u) => !fileReady(path.join(AUDIO_DIR, "upgrades", `${u.id}.wav`))
  );
  if (missingUpgrades.length === 0) {
    console.log("  [cached] All 18 native upgrade clips already exist.");
  } else {
    const batchSize = 4;
    for (let i = 0; i < missingUpgrades.length; i += batchSize) {
      if (exhaustedModels.size >= MODELS.length) {
        console.log("  [stop] All TTS models exhausted.");
        break;
      }
      const batch = missingUpgrades.slice(i, i + batchSize);
      const batchStyle =
        "warm, relaxed, natural American English speaking coach reading distinct example sentences. Read each sentence naturally, then leave a FULL 2-second completely silent pause before the next sentence. Do not say numbers or extra words.";

      if (batch.length > 1) {
        const text = batch.map((u) => u.text).join("\n\n...\n\n...\n\n");
        console.log(
          `  [gen batch] upgrades (${batch.length}): ${batch.map((b) => b.id).join(", ")}`
        );
        const result = await synthesize(text, batchStyle, "Sulafat", "en-US");
        callsMade++;
        if (result) {
          const parsed = parseWavPcm16(result.buffer);
          const split = splitSentencesBySilence(
            parsed.samples,
            parsed.sampleRate,
            batch.length
          );
          if (split.slices) {
            let batchBytes = 0;
            for (let j = 0; j < batch.length; j++) {
              const outPath = path.join(AUDIO_DIR, "upgrades", `${batch[j].id}.wav`);
              const trimmed = trimSilence(split.slices[j], parsed.sampleRate, 60);
              const resampled = downsample(trimmed, parsed.sampleRate, TARGET_SAMPLE_RATE);
              const wav = encodeWavPcm16(resampled.samples, resampled.sampleRate);
              ensureDir(outPath);
              fs.writeFileSync(outPath, wav);
              batchBytes += wav.length;
            }
            console.log(
              `    saved ${batch.length} upgrades (${result.model}, ratio=${split.ratio}, gap=${split.minGapMs}ms, ${(batchBytes / 1024).toFixed(1)} KB total)`
            );
            continue;
          }
          console.warn(
            `    [split mismatch] expected ${batch.length} sentences, closest was ${split.closest} — falling back to individual calls.`
          );
        } else {
          continue;
        }
      }

      // Fallback: synthesize individually
      for (const u of batch) {
        if (exhaustedModels.size >= MODELS.length) break;
        const outPath = path.join(AUDIO_DIR, "upgrades", `${u.id}.wav`);
        if (fileReady(outPath)) continue;
        console.log(`  [gen single] upgrades/${u.id}.wav`);
        const single = await synthesize(
          u.text,
          "warm, relaxed, natural American English speaking coach delivering an everyday phrase clearly and smoothly",
          "Sulafat",
          "en-US"
        );
        callsMade++;
        if (single) {
          const bytes = writeCompactWav(outPath, single.buffer);
          console.log(`    saved (${single.model}, ${(bytes / 1024).toFixed(1)} KB)`);
        }
      }
    }
  }

  // 5. 12 Shadowing Studio lines (1 batched call per 4-line dialogue -> 3 calls total)
  console.log("=== 5/5 Shadowing Studio ===");
  for (const dialogue of SHADOWING_CLIPS) {
    const missingIdx = [];
    for (let idx = 0; idx < dialogue.lines.length; idx++) {
      const outPath = path.join(
        AUDIO_DIR,
        "shadowing",
        dialogue.id,
        `line-${idx}.wav`
      );
      if (!fileReady(outPath)) missingIdx.push(idx);
    }

    if (missingIdx.length === 0) {
      console.log(`  [cached] shadowing/${dialogue.id} (all ${dialogue.lines.length} lines)`);
      continue;
    }
    if (exhaustedModels.size >= MODELS.length) {
      console.log("  [stop] All TTS models exhausted.");
      break;
    }

    if (missingIdx.length === dialogue.lines.length && missingIdx.length > 1) {
      const text = dialogue.lines.join("\n\n...\n\n...\n\n");
      const batchStyle = `${dialogue.style}. Read each line naturally and expressively, then leave a FULL 2-second completely silent pause before the next line. Do not say numbers or extra words.`;
      console.log(
        `  [gen batch] shadowing/${dialogue.id} (${dialogue.lines.length} lines)`
      );
      const result = await synthesize(
        text,
        batchStyle,
        dialogue.voice,
        dialogue.languageCode
      );
      callsMade++;
      if (result) {
        const parsed = parseWavPcm16(result.buffer);
        const split = splitSentencesBySilence(
          parsed.samples,
          parsed.sampleRate,
          dialogue.lines.length
        );
        if (split.slices) {
          let batchBytes = 0;
          for (let idx = 0; idx < dialogue.lines.length; idx++) {
            const outPath = path.join(
              AUDIO_DIR,
              "shadowing",
              dialogue.id,
              `line-${idx}.wav`
            );
            const trimmed = trimSilence(split.slices[idx], parsed.sampleRate, 60);
            const resampled = downsample(trimmed, parsed.sampleRate, TARGET_SAMPLE_RATE);
            const wav = encodeWavPcm16(resampled.samples, resampled.sampleRate);
            ensureDir(outPath);
            fs.writeFileSync(outPath, wav);
            batchBytes += wav.length;
          }
          console.log(
            `    saved ${dialogue.lines.length} lines (${result.model}, ratio=${split.ratio}, gap=${split.minGapMs}ms, ${(batchBytes / 1024).toFixed(1)} KB total)`
          );
          continue;
        }
        console.warn(
          `    [split mismatch] expected ${dialogue.lines.length} lines, closest was ${split.closest} — falling back to individual calls.`
        );
      } else {
        continue;
      }
    }

    for (const idx of missingIdx) {
      if (exhaustedModels.size >= MODELS.length) break;
      const outPath = path.join(
        AUDIO_DIR,
        "shadowing",
        dialogue.id,
        `line-${idx}.wav`
      );
      if (fileReady(outPath)) continue;
      console.log(`  [gen single] shadowing/${dialogue.id}/line-${idx}.wav`);
      const single = await synthesize(
        dialogue.lines[idx],
        dialogue.style,
        dialogue.voice,
        dialogue.languageCode
      );
      callsMade++;
      if (single) {
        const bytes = writeCompactWav(outPath, single.buffer);
        console.log(`    saved (${single.model}, ${(bytes / 1024).toFixed(1)} KB)`);
      }
    }
  }

  // 6. Multi-Accent Offline Packs (uk -> au -> ca -> neutral -> us csr-escalation)
  const accentOrder = ["uk", "au", "ca", "neutral", "us"];
  const accentLabelMap = {
    uk: "Southern British English",
    au: "Australian English",
    ca: "Canadian English",
    neutral: "Neutral International English",
    us: "American English",
  };

  function saveSlicedWav(outPath, sliceSamples, srcRate) {
    const trimmed = trimSilence(sliceSamples, srcRate, 60);
    const resampled = downsample(trimmed, srcRate, TARGET_SAMPLE_RATE);
    const wav = encodeWavPcm16(resampled.samples, resampled.sampleRate);
    ensureDir(outPath);
    fs.writeFileSync(outPath, wav);
    return wav.length;
  }

  async function generateWordBatch(entries, accent, label) {
    if (entries.length === 0 || exhaustedModels.size >= MODELS.length) return false;
    const text = entries.map((e) => `${e.word}.`).join("\n\n...\n\n");
    const style = `${accent.previewStyle}; clear ${accentLabelMap[accent.id]} pronunciation coach reading isolated vocabulary words. Pronounce each word once clearly and naturally, followed by a FULL 1.5 second silent pause before the next word. Do not say numbers or extra words.`;
    console.log(`  [gen words] [${accent.id}] ${label} (${entries.length} words)`);
    const result = await synthesize(text, style, accent.fallbackVoice, accent.languageCode);
    callsMade++;
    if (!result) return false;

    const parsed = parseWavPcm16(result.buffer);
    const split = splitBySilence(parsed.samples, parsed.sampleRate, entries.length);
    if (!split.slices) {
      console.warn(
        `    [split mismatch] expected ${entries.length} words, closest was ${split.closest}`
      );
      return false;
    }

    let bytes = 0;
    for (let j = 0; j < entries.length; j++) {
      bytes += saveSlicedWav(entries[j].outPath, split.slices[j], parsed.sampleRate);
    }
    console.log(
      `    saved ${entries.length} words (${result.model}, ${(bytes / 1024).toFixed(1)} KB)`
    );
    return true;
  }

  console.log("=== 6/6 Multi-Accent Offline Packs ===");
  for (const accentId of accentOrder) {
    if (exhaustedModels.size >= MODELS.length) {
      console.log("  [stop] All TTS models exhausted.");
      break;
    }
    const accent = ACCENTS.find((a) => a.id === accentId);
    if (!accent) continue;

    console.log(`--- Accent pack: ${accentId} (${accentLabelMap[accentId]}) ---`);
    const baseDir = path.join(AUDIO_DIR, "by-accent", accentId);

    // Non-US accents need drills + upgrades; US already has them at root
    if (accentId !== "us") {
      // 6a. Sound Drill Single Words (50 words in 2×25 batches, fallback to 10-word deck batches)
      const missingWords = [];
      for (const deck of DRILL_DECKS) {
        for (const word of deck.words) {
          const w = word.toLowerCase();
          const outPath = path.join(baseDir, "drills", deck.id, `${w}.wav`);
          if (!fileReady(outPath)) {
            missingWords.push({ deckId: deck.id, word: w, outPath });
          }
        }
      }

      if (missingWords.length === 0) {
        console.log(`  [cached] ${accentId} drill words (50/50)`);
      } else {
        for (let i = 0; i < missingWords.length; i += 25) {
          if (exhaustedModels.size >= MODELS.length) break;
          const batch = missingWords.slice(i, i + 25);
          const ok = await generateWordBatch(
            batch,
            accent,
            `batch ${Math.floor(i / 25) + 1}`
          );
          if (!ok && batch.length > 10 && exhaustedModels.size < MODELS.length) {
            for (let k = 0; k < batch.length; k += 10) {
              if (exhaustedModels.size >= MODELS.length) break;
              const sub = batch.slice(k, k + 10);
              await generateWordBatch(sub, accent, `sub-batch ${Math.floor(k / 10) + 1}`);
            }
          }
        }
      }

      // 6b. Sound Drill Practice Sentences (5 sentences in 1 batched call + individual fallback)
      const missingSentences = DRILL_DECKS.filter(
        (d) => !fileReady(path.join(baseDir, "drills", d.id, "sentence.wav"))
      );
      if (missingSentences.length === 0) {
        console.log(`  [cached] ${accentId} drill sentences (5/5)`);
      } else if (exhaustedModels.size < MODELS.length) {
        let batchedOk = false;
        if (missingSentences.length > 1) {
          const text = missingSentences.map((d) => d.sentence).join("\n\n...\n\n...\n\n");
          const style = `${accent.previewStyle}; clear ${accentLabelMap[accentId]} pronunciation coach reading distinct practice sentences. Leave a FULL 2-second silent pause between sentences. Do not say numbers or extra words.`;
          console.log(
            `  [gen batch] [${accentId}] drill sentences (${missingSentences.length})`
          );
          const res = await synthesize(text, style, accent.fallbackVoice, accent.languageCode);
          callsMade++;
          if (res) {
            const parsed = parseWavPcm16(res.buffer);
            const split = splitSentencesBySilence(
              parsed.samples,
              parsed.sampleRate,
              missingSentences.length
            );
            if (split.slices) {
              let bytes = 0;
              for (let j = 0; j < missingSentences.length; j++) {
                const outPath = path.join(
                  baseDir,
                  "drills",
                  missingSentences[j].id,
                  "sentence.wav"
                );
                bytes += saveSlicedWav(outPath, split.slices[j], parsed.sampleRate);
              }
              console.log(
                `    saved ${missingSentences.length} sentences (${res.model}, ${(bytes / 1024).toFixed(1)} KB)`
              );
              batchedOk = true;
            }
          }
        }
        if (!batchedOk) {
          for (const d of missingSentences) {
            if (exhaustedModels.size >= MODELS.length) break;
            const outPath = path.join(baseDir, "drills", d.id, "sentence.wav");
            if (fileReady(outPath)) continue;
            console.log(`  [gen single] [${accentId}] drills/${d.id}/sentence.wav`);
            const single = await synthesize(
              d.sentence,
              `${accent.previewStyle}; ${d.ttsStyleCue}`,
              accent.fallbackVoice,
              accent.languageCode
            );
            callsMade++;
            if (single) {
              const bytes = writeCompactWav(outPath, single.buffer);
              console.log(`    saved (${single.model}, ${(bytes / 1024).toFixed(1)} KB)`);
            }
          }
        }
      }

      // 6c. Native Upgrades (18 phrases in batches of 4 + individual fallback)
      const missingUpgrades = UPGRADE_CLIPS.filter(
        (u) => !fileReady(path.join(baseDir, "upgrades", `${u.id}.wav`))
      );
      if (missingUpgrades.length === 0) {
        console.log(`  [cached] ${accentId} upgrades (18/18)`);
      } else {
        for (let i = 0; i < missingUpgrades.length; i += 4) {
          if (exhaustedModels.size >= MODELS.length) break;
          const batch = missingUpgrades.slice(i, i + 4);
          let batchedOk = false;
          if (batch.length > 1) {
            const text = batch.map((u) => u.text).join("\n\n...\n\n...\n\n");
            const style = `${accent.previewStyle}; ${accentLabelMap[accentId]} speaking coach reading distinct everyday phrases. Leave a FULL 2-second completely silent pause between sentences. Do not say numbers or extra words.`;
            console.log(
              `  [gen batch] [${accentId}] upgrades (${batch.length}): ${batch.map((b) => b.id).join(", ")}`
            );
            const res = await synthesize(text, style, accent.fallbackVoice, accent.languageCode);
            callsMade++;
            if (res) {
              const parsed = parseWavPcm16(res.buffer);
              const split = splitSentencesBySilence(
                parsed.samples,
                parsed.sampleRate,
                batch.length
              );
              if (split.slices) {
                let bytes = 0;
                for (let j = 0; j < batch.length; j++) {
                  const outPath = path.join(baseDir, "upgrades", `${batch[j].id}.wav`);
                  bytes += saveSlicedWav(outPath, split.slices[j], parsed.sampleRate);
                }
                console.log(
                  `    saved ${batch.length} upgrades (${res.model}, ${(bytes / 1024).toFixed(1)} KB)`
                );
                batchedOk = true;
              }
            }
          }
          if (!batchedOk) {
            for (const u of batch) {
              if (exhaustedModels.size >= MODELS.length) break;
              const outPath = path.join(baseDir, "upgrades", `${u.id}.wav`);
              if (fileReady(outPath)) continue;
              console.log(`  [gen single] [${accentId}] upgrades/${u.id}.wav`);
              const single = await synthesize(
                u.text,
                `${accent.previewStyle}; clear everyday phrasing`,
                accent.fallbackVoice,
                accent.languageCode
              );
              callsMade++;
              if (single) {
                const bytes = writeCompactWav(outPath, single.buffer);
                console.log(`    saved (${single.model}, ${(bytes / 1024).toFixed(1)} KB)`);
              }
            }
          }
        }
      }
    }

    // 6d. Shadowing Studio dialogues (skip exact root defaults)
    for (const dialogue of SHADOWING_CLIPS) {
      if (accentId === "uk" && dialogue.id === "csr-escalation") continue;
      if (accentId === "us" && dialogue.id !== "csr-escalation") continue;
      if (exhaustedModels.size >= MODELS.length) break;

      const missingIdx = [];
      for (let idx = 0; idx < dialogue.lines.length; idx++) {
        const outPath = path.join(
          baseDir,
          "shadowing",
          dialogue.id,
          `line-${idx}.wav`
        );
        if (!fileReady(outPath)) missingIdx.push(idx);
      }
      if (missingIdx.length === 0) {
        console.log(`  [cached] [${accentId}] shadowing/${dialogue.id}`);
        continue;
      }

      let batchedOk = false;
      if (missingIdx.length === dialogue.lines.length && missingIdx.length > 1) {
        const text = dialogue.lines.join("\n\n...\n\n...\n\n");
        const style = `${accent.previewStyle}; natural ${accentLabelMap[accentId]} speaker reading dialogue lines. Leave a FULL 2-second completely silent pause between lines. Do not say numbers or extra words.`;
        console.log(
          `  [gen batch] [${accentId}] shadowing/${dialogue.id} (${dialogue.lines.length} lines)`
        );
        const res = await synthesize(text, style, accent.fallbackVoice, accent.languageCode);
        callsMade++;
        if (res) {
          const parsed = parseWavPcm16(res.buffer);
          const split = splitSentencesBySilence(
            parsed.samples,
            parsed.sampleRate,
            dialogue.lines.length
          );
          if (split.slices) {
            let bytes = 0;
            for (let idx = 0; idx < dialogue.lines.length; idx++) {
              const outPath = path.join(
                baseDir,
                "shadowing",
                dialogue.id,
                `line-${idx}.wav`
              );
              bytes += saveSlicedWav(outPath, split.slices[idx], parsed.sampleRate);
            }
            console.log(
              `    saved ${dialogue.lines.length} lines (${res.model}, ${(bytes / 1024).toFixed(1)} KB)`
            );
            batchedOk = true;
          }
        }
      }
      if (!batchedOk) {
        for (const idx of missingIdx) {
          if (exhaustedModels.size >= MODELS.length) break;
          const outPath = path.join(
            baseDir,
            "shadowing",
            dialogue.id,
            `line-${idx}.wav`
          );
          if (fileReady(outPath)) continue;
          console.log(`  [gen single] [${accentId}] shadowing/${dialogue.id}/line-${idx}.wav`);
          const single = await synthesize(
            dialogue.lines[idx],
            `${accent.previewStyle}; natural ${accentLabelMap[accentId]} tone`,
            accent.fallbackVoice,
            accent.languageCode
          );
          callsMade++;
          if (single) {
            const bytes = writeCompactWav(outPath, single.buffer);
            console.log(`    saved (${single.model}, ${(bytes / 1024).toFixed(1)} KB)`);
          }
        }
      }
    }
  }

  const manifest = buildManifest();
  const stats = computeDirStats(AUDIO_DIR);
  const wordCount = Object.values(manifest.drills).reduce(
    (sum, d) => sum + Object.keys(d.words ?? {}).length,
    0
  );
  const sentenceCount = Object.values(manifest.drills).filter((d) => d.sentence).length;
  const accentCount = Object.keys(manifest.accents).length;
  const upgradeCount = Object.keys(manifest.upgrades ?? {}).length;
  const shadowingCount = Object.values(manifest.shadowing ?? {}).reduce(
    (sum, d) => sum + Object.keys(d).length,
    0
  );

  console.log("=== Summary ===");
  console.log(`  API calls made: ${callsMade}`);
  console.log(`  Root US Sentences: ${sentenceCount}/5`);
  console.log(`  Root US Words: ${wordCount}/50`);
  console.log(`  Accents: ${accentCount}/5`);
  console.log(`  Root US Upgrades: ${upgradeCount}/18`);
  console.log(`  Root Shadowing lines: ${shadowingCount}/12`);
  for (const aId of ["uk", "au", "ca", "neutral", "us"]) {
    const pack = manifest.byAccent?.[aId] ?? {};
    const w = Object.values(pack.drills ?? {}).reduce(
      (s, d) => s + Object.keys(d.words ?? {}).length,
      0
    );
    const sn = Object.values(pack.drills ?? {}).filter((d) => d.sentence).length;
    const u = Object.keys(pack.upgrades ?? {}).length;
    const sh = Object.values(pack.shadowing ?? {}).reduce(
      (s, d) => s + Object.keys(d).length,
      0
    );
    console.log(
      `  byAccent[${aId}]: words=${w}${aId === "us" ? "(root)" : "/50"}, sentences=${sn}${aId === "us" ? "(root)" : "/5"}, upgrades=${u}${aId === "us" ? "(root)" : "/18"}, shadowing=${sh}`
    );
  }
  console.log(
    `  Total files: ${stats.count} (${(stats.totalBytes / 1024 / 1024).toFixed(2)} MB)`
  );
  console.log(`  Manifest written to ${MANIFEST_PATH}`);
}

main().catch((err) => {
  console.error("Failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
