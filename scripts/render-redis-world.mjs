import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { buildSrt, groupCaptionPhrases, sanitizeWordTimings } from "../src/utils/captions.ts";
import { prepareSpeechText, restoreDisplayWords } from "./pronunciation.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FPS = 30;
const TOTAL_FRAMES = 1740; // 58.0s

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
    } catch {
      // non-fatal
    }
  }
  return sfxFiles;
}

/**
 * 8 choreographed beats aligned to RedisWorldComposition frame boundaries (58.0s total).
 * displayText is shown in captions; spokenText is sent to TTS with exact pronunciations.
 */
const BEATS = [
  {
    id: "hook",
    startFrame: 0,
    endFrame: 120,
    speed: 1.22,
    displayText: "Your database isn't slow. You're repeating yourself.",
    spokenText: "Your database isn't slow. You're repeating yourself.",
  },
  {
    id: "problem",
    startFrame: 120,
    endFrame: 270,
    speed: 1.2,
    displayText: "Every click fires the exact same PostgreSQL disk query, piling up latency past 480ms.",
    spokenText: "Every click fires the exact same Post Gress Cue Ell disk query, piling up latency past four hundred eighty milliseconds.",
  },
  {
    id: "fix",
    startFrame: 270,
    endFrame: 510,
    speed: 1.18,
    displayText: "Drop Redis in RAM right next to your server. Repeat requests snap back early, and database CPU plunges.",
    spokenText: "Drop Reddiss in RAM right next to your server. Repeat requests snap back early, and database CPU plunges.",
  },
  {
    id: "one-request",
    startFrame: 510,
    endFrame: 930,
    speed: 1.18,
    displayText: "Follow one request: check Redis—MISS! It fetches PostgreSQL, saves the key with a 60s TTL, and returns. Next request? HIT in 0.4ms—until the TTL drains and the key vanishes.",
    spokenText: "Follow one request: check Reddiss—MISS! It fetches Post Gress Cue Ell, saves the key with a sixty second Tee Tee Ell, and returns. Next request? HIT in zero point four milliseconds—until the Tee Tee Ell drains and the key vanishes.",
  },
  {
    id: "proof",
    startFrame: 930,
    endFrame: 1170,
    speed: 1.18,
    displayText: "Look at the illustrative race: disk queries crawl to 480ms while RAM cache finishes in 0.4ms—roughly 1,000× faster.",
    spokenText: "Look at the illustrative race: disk queries crawl to four hundred eighty milliseconds while RAM cash finishes in zero point four milliseconds—roughly one thousand times faster.",
  },
  {
    id: "code",
    startFrame: 1170,
    endFrame: 1440,
    speed: 1.16,
    displayText: "Five lines in production: call redis.get() first. On a miss, query PostgreSQL, then call redis.set() with a 60s expiry.",
    spokenText: "Five lines in production: call Reddiss dot get first. On a miss, query Post Gress Cue Ell, then call Reddiss dot set with a sixty second expiry.",
  },
  {
    id: "gotcha",
    startFrame: 1440,
    endFrame: 1590,
    speed: 1.18,
    displayText: "Keep the real copy in your database. Depending on settings, a Redis restart can lose cached data.",
    spokenText: "Keep the real copy in your database. Depending on settings, a Reddiss restart can lose cashed data.",
  },
  {
    id: "quiz",
    startFrame: 1590,
    endFrame: 1740,
    speed: 1.24,
    displayText: "Quiz: a user renames themselves, but sees the old name for 60s. Best fix? A, B, or C!",
    spokenText: "Quiz: a user renames themselves, but sees the old name for sixty seconds. Best fix? A, B, or C!",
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
async function synthKokoro(spokenText, outAbsPath, speed) {
  if (!cachedKokoro) {
    const { KokoroTTS } = await import("kokoro-js");
    cachedKokoro = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
      dtype: "q8",
      device: "cpu",
    });
  }
  const voice = process.env.KOKORO_VOICE || "am_michael";
  const tmpWav = outAbsPath.replace(/\.mp3$/i, ".wav");
  try {
    const audio = await cachedKokoro.generate(spokenText, { voice, speed });
    await audio.save(tmpWav);
    execFileSync(
      FFMPEG_BIN,
      ["-y", "-i", tmpWav, "-c:a", "libmp3lame", "-b:a", "192k", outAbsPath],
      { stdio: "ignore", timeout: 25000, env: getMediaEnv(FFMPEG_BIN) }
    );
    return { provider: `kokoro-82m (${voice})`, durationSec: probeDuration(outAbsPath).durationSec };
  } finally {
    fs.rmSync(tmpWav, { force: true });
  }
}

async function synthEdgeFallback(spokenText, outAbsPath) {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 12000, synthesisTimeoutMs: 25000 });
  const tmpDir = path.join(path.dirname(outAbsPath), `_tmp_${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    await tts.setMetadata(
      "en-US-BrianMultilingualNeural",
      OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
      { wordBoundaryEnabled: true }
    );
    const { audioFilePath } = await tts.toFile(tmpDir, spokenText, { rate: "+10%", pitch: "+3Hz" });
    fs.copyFileSync(audioFilePath, outAbsPath);
    return { provider: "edge-tts (BrianMultilingual)", durationSec: probeDuration(outAbsPath).durationSec };
  } finally {
    try { tts.close(); } catch {}
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  console.log("\n🎬 Rendering RedisWorld Continuous-World Explainer (58.0s, @_stacktheory)");
  const audioDir = path.join(ROOT, "public", "audio", "redis-world");
  fs.rmSync(audioDir, { recursive: true, force: true });
  fs.mkdirSync(audioDir, { recursive: true });

  const sfxFiles = ensureSemanticSfx();
  const sceneTimings = [];
  const allWords = [];

  for (let i = 0; i < BEATS.length; i++) {
    const beat = BEATS[i];
    const slotDurSec = (beat.endFrame - beat.startFrame) / FPS;
    const filename = `beat-${i}-${beat.id}.mp3`;
    const absPath = path.join(audioDir, filename);
    const relPath = `audio/redis-world/${filename}`;

    process.stdout.write(`   • Beat ${i + 1}/8 (${beat.id}, slot ${slotDurSec.toFixed(1)}s)... `);

    let res;
    try {
      res = await synthKokoro(beat.spokenText, absPath, beat.speed);
    } catch {
      res = await synthEdgeFallback(beat.spokenText, absPath);
    }

    // If audio is slightly longer than its beat slot, gently speed up via ffmpeg atempo so it fits cleanly!
    let finalDur = res.durationSec;
    if (finalDur > slotDurSec - 0.15) {
      const tempo = Math.min(1.38, (finalDur / (slotDurSec - 0.18)));
      const tmpFit = absPath.replace(/\.mp3$/i, ".fit.mp3");
      execFileSync(
        FFMPEG_BIN,
        ["-y", "-i", absPath, "-af", `atempo=${tempo.toFixed(3)}`, "-c:a", "libmp3lame", "-b:a", "192k", tmpFit],
        { stdio: "ignore", timeout: 15000, env: getMediaEnv(FFMPEG_BIN) }
      );
      fs.renameSync(tmpFit, absPath);
      finalDur = probeDuration(absPath).durationSec;
    }

    console.log(`${finalDur.toFixed(2)}s [${res.provider}]`);

    sceneTimings.push({
      startFrame: beat.startFrame,
      durationInFrames: beat.endFrame - beat.startFrame,
      audioFile: relPath,
    });

    const beatStartSec = beat.startFrame / FPS;
    const beatWords = estimateWordTimings(beat.displayText, beatStartSec, Math.min(finalDur, slotDurSec - 0.1));
    allWords.push(...beatWords);
  }

  const cleanWords = sanitizeWordTimings(allWords);
  const inputProps = {
    words: cleanWords,
    sceneTimings,
    sfxFiles,
    totalDurationInFrames: TOTAL_FRAMES,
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

  // Broadcast -14 LUFS loudness mastering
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

  const postPath = path.join(outDir, "redis-world-explained_post.txt");
  fs.writeFileSync(
    postPath,
    [
      `=== INSTAGRAM REELS CAPTION (@_stacktheory — COPY & PASTE) ===`,
      `Your database isn't slow—you're just asking it the exact same question from disk over and over. Put Redis in RAM right next to your server, and repeat reads return in under 1ms.`,
      ``,
      `Quick Check: A user renames themselves but still sees their old name for up to 60 seconds. Best fix?`,
      `A) Shorten TTL to 1 second`,
      `B) Delete the key after the database update`,
      `C) Add a bigger Redis server`,
      ``,
      `Drop A, B, or C below — full explanation is in the pinned comment!`,
      ``,
      `#_stacktheory #stacktheory #systemdesign #redis #backend #softwareengineering #codinginterview`,
      ``,
      `=== FIRST PINNED COMMENT (POST & PIN IMMEDIATELY) ===`,
      `Answer: B — Delete the key after the database update (Cache Invalidation)! Shortening TTL to 1s (A) destroys your cache hit rate and hammers PostgreSQL again, and adding a bigger Redis server (C) just stores the stale name in more RAM. Always invalidate (DEL) or update the key on write, and keep a 60s TTL as your safety net!`,
      ``,
      `=== YOUTUBE SHORTS ===`,
      `Title: Your Database Isn't Slow. You're Repeating Yourself (Redis in 58s) #systemdesign`,
      `Description: One continuous visual walkthrough of how Redis RAM caching sits in front of PostgreSQL disk storage—cache miss, cache hit, 60s TTL expiry, 5-line cache-aside code, and the restart gotcha. Follow @_stacktheory.`,
      ``,
    ].join("\n"),
    "utf8"
  );

  console.log(`✅ Done!`);
  console.log(`   Video:     ${outMp4}`);
  console.log(`   Subtitles: ${srtPath}`);
  console.log(`   Post copy: ${postPath}\n`);
}

main().catch((err) => {
  console.error("❌ Render failed:", err);
  process.exit(1);
});
