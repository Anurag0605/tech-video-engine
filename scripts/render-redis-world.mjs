import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { buildSrt, sanitizeWordTimings } from "../src/utils/captions.ts";
import { prepareSpeechText } from "./pronunciation.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FPS = 30;
const BEAT_BREATH_SEC = 0.28; // Clean breathing pause between beats — ZERO cut-off words!

function findMediaBinary(name) {
  const archMap = {
    "darwin-arm64": "compositor-darwin-arm64",
    "darwin-x64": "compositor-darwin-x64",
    "linux-x64": "compositor-linux-x64-gnu",
    "linux-arm64": "compositor-linux-arm64-gnu",
  };
  const pkg = archMap[`${process.platform}-${process.arch}`];
  if (pkg) {
    const candidate = path.join(ROOT, "node_modules", "@remotion", pkg, name);
    if (fs.existsSync(candidate)) return candidate;
  }
  return name;
}

const FFMPEG_BIN = findMediaBinary("ffmpeg");
const FFPROBE_BIN = findMediaBinary("ffprobe");

function getMediaEnv(binPath) {
  const binDir = path.isAbsolute(binPath) ? path.dirname(binPath) : undefined;
  return binDir
    ? {
        ...process.env,
        DYLD_LIBRARY_PATH: [binDir, process.env.DYLD_LIBRARY_PATH].filter(Boolean).join(":"),
        LD_LIBRARY_PATH: [binDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(":"),
      }
    : process.env;
}

function probeDuration(filePath) {
  try {
    const out = execFileSync(
      FFPROBE_BIN,
      ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", filePath],
      { encoding: "utf8", timeout: 10000, env: getMediaEnv(FFPROBE_BIN) }
    );
    const parsed = JSON.parse(out);
    const streams = parsed.streams || [];
    return {
      ok: true,
      durationSec: Number(parsed?.format?.duration || 0),
      hasVideo: streams.some((s) => s.codec_type === "video"),
      hasAudio: streams.some((s) => s.codec_type === "audio"),
    };
  } catch {
    return { ok: false, durationSec: 0, hasVideo: false, hasAudio: false };
  }
}

function ensureSemanticSfx() {
  const dir = path.join(ROOT, "public", "sfx");
  fs.mkdirSync(dir, { recursive: true });
  const specs = [
    { key: "hit", file: "hit.mp3", filter: "sine=frequency=880:duration=0.09,volume=0.35" },
    { key: "miss", file: "miss.mp3", filter: "sine=frequency=210:duration=0.11,volume=0.38" },
    { key: "expire", file: "expire.mp3", filter: "sine=frequency=440:duration=0.08,volume=0.3" },
  ];
  const sfxFiles = {};
  for (const s of specs) {
    const abs = path.join(dir, s.file);
    try {
      execFileSync(
        FFMPEG_BIN,
        ["-y", "-f", "lavfi", "-i", s.filter, "-c:a", "libmp3lame", "-b:a", "128k", abs],
        { stdio: "ignore", timeout: 10000, env: getMediaEnv(FFMPEG_BIN) }
      );
      if (fs.existsSync(abs) && fs.statSync(abs).size > 300) {
        sfxFiles[s.key] = `sfx/${s.file}`;
      }
    } catch {}
  }
  return sfxFiles;
}

/**
 * 8 beats: displayText drives captions; master IPA lexicon (pronunciation/lexicon.json)
 * automatically converts technical terms into native Kokoro IPA phonemes!
 */
const BEATS = [
  {
    id: "hook",
    speed: 1.24,
    displayText: "Your database isn't slow. You're just asking it the same question over and over.",
    speechSource: "Your database isn't slow. You're just asking it the same question over and over.",
  },
  {
    id: "problem",
    speed: 1.24,
    displayText: "Every click sends the exact same query to PostgreSQL on disk, so wait times climb past 480ms.",
    speechSource: "Every click sends the exact same query to PostgreSQL on disk, so wait times climb past 480ms.",
  },
  {
    id: "fix",
    speed: 1.24,
    displayText: "Put Redis in RAM right next to your server. Repeat requests come back right away, and database load drops fast.",
    speechSource: "Put Redis in RAM right next to your server. Repeat requests come back right away, and database load drops fast.",
  },
  {
    id: "one-request",
    speed: 1.24,
    displayText: "Watch one request: it checks Redis—MISS! So it reads PostgreSQL, saves the answer with a 60s TTL, and returns. Next request? HIT in 0.4ms—until the timer runs out and the key disappears.",
    speechSource: "Watch one request: it checks Redis—MISS! So it reads PostgreSQL, saves the answer with a sixty second TTL, and returns. Next request? HIT in 0.4ms—until the timer runs out and the key disappears.",
  },
  {
    id: "proof",
    speed: 1.24,
    displayText: "Look at the speed gap: disk reads take around 480ms, while RAM cache takes 0.4ms—about 1,000× faster.",
    speechSource: "Look at the speed gap: disk reads take around 480ms, while RAM cache takes 0.4ms—about 1,000× faster.",
  },
  {
    id: "code",
    speed: 1.2,
    displayText: "In code, it's five simple lines: check redis.get() first. If it's missing, read PostgreSQL, then save it with redis.set() for 60 seconds.",
    speechSource: "In code, it's five simple lines: check Redis dot get first. If it's missing, read PostgreSQL, then save it with Redis dot set for sixty seconds.",
  },
  {
    id: "gotcha",
    speed: 1.22,
    displayText: "Always keep the real data in your database. If Redis restarts, cached data in RAM can be lost.",
    speechSource: "Always keep the real data in your database. If Redis restarts, cached data in RAM can be lost.",
  },
  {
    id: "quiz",
    speed: 1.24,
    displayText: "Quick quiz: a user changes their name, but still sees the old one for 60s. What's the best fix? A, B, or C!",
    speechSource: "Quick quiz: a user changes their name, but still sees the old one for sixty seconds. What's the best fix? A, B, or C!",
  },
];

function estimateWordTimings(text, startOffsetSec, totalDurationSec) {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  const totalChars = tokens.reduce((acc, w) => acc + Math.max(2, w.length), 0);
  let cursor = startOffsetSec;
  return tokens.map((word) => {
    const dur = (Math.max(2, word.length) / totalChars) * totalDurationSec;
    const item = {
      text: word,
      startSec: Number(cursor.toFixed(3)),
      endSec: Number((cursor + dur).toFixed(3)),
    };
    cursor += dur;
    return item;
  });
}

let cachedKokoro = null;
async function synthKokoro(speechSource, outAbsPath, speed) {
  if (!cachedKokoro) {
    const { KokoroTTS } = await import("kokoro-js");
    cachedKokoro = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
      dtype: "q8",
      device: "cpu",
    });
  }
  const prep = prepareSpeechText(speechSource, {}, { engine: "kokoro" });
  const voice = process.env.KOKORO_VOICE || "am_michael";
  const tmpWav = outAbsPath.replace(/\.mp3$/i, ".wav");
  try {
    const audio = await cachedKokoro.generate(prep.spokenText, { voice, speed });
    await audio.save(tmpWav);
    execFileSync(
      FFMPEG_BIN,
      ["-y", "-i", tmpWav, "-c:a", "libmp3lame", "-b:a", "192k", outAbsPath],
      { stdio: "ignore", timeout: 25000, env: getMediaEnv(FFMPEG_BIN) }
    );
    return { provider: `kokoro-82m IPA (${voice})`, durationSec: probeDuration(outAbsPath).durationSec };
  } finally {
    fs.rmSync(tmpWav, { force: true });
  }
}

async function synthEdgeFallback(speechSource, outAbsPath) {
  const prep = prepareSpeechText(speechSource, {}, { engine: "respell" });
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 12000, synthesisTimeoutMs: 25000 });
  const tmpDir = path.join(path.dirname(outAbsPath), `_tmp_${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    await tts.setMetadata("en-US-BrianMultilingualNeural", OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, {
      wordBoundaryEnabled: true,
    });
    const { audioFilePath } = await tts.toFile(tmpDir, prep.spokenText, { rate: "+10%", pitch: "+3Hz" });
    fs.copyFileSync(audioFilePath, outAbsPath);
    return { provider: "edge-tts (BrianMultilingual)", durationSec: probeDuration(outAbsPath).durationSec };
  } finally {
    try { tts.close(); } catch {}
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  console.log("\n🎬 Rendering Audio-Driven Smooth RedisWorld Explainer (@_stacktheory)");
  const audioDir = path.join(ROOT, "public", "audio", "redis-world");
  fs.rmSync(audioDir, { recursive: true, force: true });
  fs.mkdirSync(audioDir, { recursive: true });

  const sfxFiles = ensureSemanticSfx();
  const sceneTimings = [];
  const beatWindows = [];
  const allWords = [];
  let cursorFrames = 0;

  for (let i = 0; i < BEATS.length; i++) {
    const beat = BEATS[i];
    const filename = `beat-${i}-${beat.id}.mp3`;
    const absPath = path.join(audioDir, filename);
    const relPath = `audio/redis-world/${filename}`;

    process.stdout.write(`   • Beat ${i + 1}/8 (${beat.id})... `);

    let res;
    try {
      res = await synthKokoro(beat.speechSource, absPath, beat.speed);
    } catch {
      res = await synthEdgeFallback(beat.speechSource, absPath);
    }

    // Audio-driven window: full audio duration + clean 0.28s breathing gap (zero clipping!)
    const extraHoldSec = beat.id === "quiz" ? 1.2 : BEAT_BREATH_SEC;
    const durationInFrames = Math.ceil((res.durationSec + extraHoldSec) * FPS);
    const startFrame = cursorFrames;
    const endFrame = cursorFrames + durationInFrames;

    console.log(`${res.durationSec.toFixed(2)}s -> window ${(durationInFrames / FPS).toFixed(2)}s [${res.provider}]`);

    beatWindows.push([startFrame, endFrame]);
    sceneTimings.push({
      startFrame,
      durationInFrames,
      audioFile: relPath,
    });

    allWords.push(...estimateWordTimings(beat.displayText, startFrame / FPS, res.durationSec));
    cursorFrames = endFrame;
  }

  const totalDurationInFrames = cursorFrames + 12;
  const cleanWords = sanitizeWordTimings(allWords);
  console.log(`⏱️  Total smooth duration: ${(totalDurationInFrames / FPS).toFixed(1)}s (${totalDurationInFrames} frames) — ZERO clipped beats!`);

  const inputProps = {
    words: cleanWords,
    sceneTimings,
    beatWindows,
    sfxFiles,
    totalDurationInFrames,
  };

  console.log("📦 Bundling RedisWorld composition...");
  const serveUrl = await bundle({
    entryPoint: path.join(ROOT, "src", "index.ts"),
    webpackOverride: (c) => c,
  });

  const composition = await selectComposition({
    serveUrl,
    id: "RedisWorld",
    inputProps,
  });

  const outDir = path.join(ROOT, "out");
  fs.mkdirSync(outDir, { recursive: true });
  const outMp4 = path.join(outDir, "redis-world-explained.mp4");

  console.log(`🎥 Rendering 1080×1920 MP4 -> ${outMp4}`);
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: outMp4,
    inputProps,
    onProgress: ({ progress }) => {
      process.stdout.write(`\r   Rendering: ${Math.round(progress * 100)}%`);
    },
  });
  console.log("\n");

  const tmpMaster = outMp4.replace(/\.mp4$/i, ".mastered.mp4");
  execFileSync(
    FFMPEG_BIN,
    ["-y", "-i", outMp4, "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", tmpMaster],
    { stdio: "ignore", timeout: 30000, env: getMediaEnv(FFMPEG_BIN) }
  );
  fs.renameSync(tmpMaster, outMp4);
  console.log("🎚️  Mastered audio to -14 LUFS");

  const info = probeDuration(outMp4);
  console.log(`🔎 Verified MP4: video=${info.hasVideo}, audio=${info.hasAudio}, duration=${info.durationSec.toFixed(1)}s`);

  const srtPath = path.join(outDir, "redis-world-explained.srt");
  fs.writeFileSync(srtPath, buildSrt(cleanWords), "utf8");

  console.log(`✅ Done!`);
  console.log(`   Video:     ${outMp4}`);
  console.log(`   Subtitles: ${srtPath}\n`);
}

main().catch((err) => {
  console.error("❌ Render failed:", err);
  process.exit(1);
});
