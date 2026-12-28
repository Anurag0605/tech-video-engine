import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import {
  buildSrt,
  groupCaptionPhrases,
  sanitizeWordTimings,
} from "../src/utils/captions.ts";
import {
  COMPLEXITY_PROFILES,
  DEFAULT_BRAND_HANDLE,
  resolveVisualPreset,
} from "../src/types.ts";
import {
  MAX_TARGET_DURATION_SEC,
  MIN_TARGET_DURATION_SEC,
  validateCaptionIntegrity,
  validateScript,
} from "./validate.mjs";
import { prepareSpeechText, restoreDisplayWords } from "./pronunciation.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const FPS = 30;
const MIN_AUDIO_BYTES = 2048;

const FALLBACK_VOICES = [
  "en-US-BrianMultilingualNeural",
  "en-US-BrianNeural",
  "en-US-EmmaMultilingualNeural",
  "en-US-AndrewNeural",
];

let cachedKokoroModel = null;

async function getKokoroModel() {
  if (!cachedKokoroModel) {
    const { KokoroTTS } = await import("kokoro-js");
    cachedKokoroModel = await KokoroTTS.from_pretrained(
      "onnx-community/Kokoro-82M-v1.0-ONNX",
      { dtype: "q8", device: "cpu" }
    );
  }
  return cachedKokoroModel;
}

function getKokoroSpeed(sceneType) {
  switch (sceneType) {
    case "hook":
      return 1.24;
    case "interview-hook":
    case "outro":
      return 1.22;
    case "compare":
    case "annotated-chart":
    case "metric-spotlight":
      return 1.2;
    case "code":
      return 1.14;
    default:
      return 1.18;
  }
}

/**
 * Unlimited free hyper-realistic local neural TTS via Kokoro-82M (ONNX CPU).
 * Saves WAV -> converts to high-bitrate MP3 via bundled ffmpeg.
 */
async function tryKokoroTTS(spokenText, displayText, outAbsPath, sceneType) {
  const voice = process.env.KOKORO_VOICE || "am_michael";
  const speed = getKokoroSpeed(sceneType);
  const tts = await getKokoroModel();
  const tmpWav = outAbsPath.replace(/\.mp3$/i, ".kokoro.wav");
  try {
    const audio = await tts.generate(spokenText, { voice, speed });
    await audio.save(tmpWav);
    execFileSync(
      FFMPEG_BIN,
      ["-y", "-i", tmpWav, "-c:a", "libmp3lame", "-b:a", "192k", outAbsPath],
      { stdio: "ignore", timeout: 25000, env: getMediaEnv(FFMPEG_BIN) }
    );
    const stats = fs.statSync(outAbsPath);
    if (stats.size < MIN_AUDIO_BYTES) {
      throw new Error(`Kokoro produced empty MP3 (${stats.size} bytes)`);
    }
    const probe = probeMediaInfo(outAbsPath);
    const durationSec =
      probe.ok && probe.durationSec > 0.5 ? probe.durationSec : stats.size / 24000;
    return {
      provider: `kokoro-82m (${voice})`,
      durationSec,
      words: sanitizeWordTimings(estimateWordTimings(displayText, 0, durationSec)),
    };
  } finally {
    fs.rmSync(tmpWav, { force: true });
  }
}

/**
 * Dynamic scene-aware prosody so voice delivery sounds like an engaging
 * tech creator rather than a flat, monotonous narrator.
 */
function getSceneProsody(sceneType) {
  switch (sceneType) {
    case "hook":
      return { rate: "+11%", pitch: "+4Hz" };
    case "compare":
    case "metric-spotlight":
    case "annotated-chart":
      return { rate: "+9%", pitch: "+3Hz" };
    case "code":
      return { rate: "+6%", pitch: "+1Hz" };
    case "interview-hook":
    case "outro":
      return { rate: "+10%", pitch: "+4Hz" };
    default:
      return { rate: "+8%", pitch: "+2Hz" };
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Locate ffmpeg / ffprobe — prefers Remotion's bundled binaries, falls back to PATH.
 */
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

/**
 * Synthesize a subtle, warm 55ms studio transition tap once (public/sfx/tick.mp3)
 * using Remotion's bundled ffmpeg — zero external audio assets required.
 */
function ensureStudioSfx() {
  const sfxDir = path.join(ROOT, "public", "sfx");
  const tickPath = path.join(sfxDir, "tick.mp3");
  if (fs.existsSync(tickPath) && fs.statSync(tickPath).size > 400) {
    return "sfx/tick.mp3";
  }
  try {
    fs.mkdirSync(sfxDir, { recursive: true });
    execFileSync(
      FFMPEG_BIN,
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=520:duration=0.055",
        "-af",
        "volume=0.35",
        "-c:a",
        "libmp3lame",
        "-b:a",
        "128k",
        tickPath,
      ],
      { stdio: "ignore", timeout: 10000, env: getMediaEnv(FFMPEG_BIN) }
    );
    if (fs.existsSync(tickPath) && fs.statSync(tickPath).size > 400) {
      return "sfx/tick.mp3";
    }
  } catch {
    // non-fatal: proceed cleanly without transition SFX
  }
  return undefined;
}

/**
 * Master final MP4 audio to broadcast -14 LUFS (YouTube Shorts / Instagram Reels standard)
 * while stream-copying the H.264 video losslessly (<1s).
 */
function masterAudioLoudness(mp4Path) {
  const tmpOut = mp4Path.replace(/\.mp4$/i, ".mastered.mp4");
  try {
    execFileSync(
      FFMPEG_BIN,
      [
        "-y",
        "-i",
        mp4Path,
        "-c:v",
        "copy",
        "-af",
        "loudnorm=I=-14:TP=-1.5:LRA=11",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        tmpOut,
      ],
      { stdio: "ignore", timeout: 30000, env: getMediaEnv(FFMPEG_BIN) }
    );
    if (fs.existsSync(tmpOut) && fs.statSync(tmpOut).size > 50000) {
      fs.renameSync(tmpOut, mp4Path);
      console.log("🎚️  Mastered audio to -14 LUFS (broadcast loudness)");
    }
  } catch (err) {
    fs.rmSync(tmpOut, { force: true });
    console.warn(`⚠️  Loudness mastering skipped (${err.message})`);
  }
}

/**
 * Measure exact media duration in seconds using ffprobe.
 */
function probeMediaInfo(filePath) {
  try {
    const out = execFileSync(
      FFPROBE_BIN,
      [
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        filePath,
      ],
      { encoding: "utf8", timeout: 10000, env: getMediaEnv(FFPROBE_BIN) }
    );
    const parsed = JSON.parse(out);
    const durationSec = Number(parsed?.format?.duration || 0);
    const streams = Array.isArray(parsed?.streams) ? parsed.streams : [];
    const hasAudio = streams.some((s) => s.codec_type === "audio");
    const hasVideo = streams.some((s) => s.codec_type === "video");
    const audioStream = streams.find((s) => s.codec_type === "audio");
    const audioDurationSec = Number(audioStream?.duration || durationSec || 0);
    return { ok: true, durationSec, audioDurationSec, hasAudio, hasVideo };
  } catch (err) {
    return { ok: false, error: err.message, durationSec: 0, audioDurationSec: 0, hasAudio: false, hasVideo: false };
  }
}

/**
 * Estimate word timings cleanly when word boundary metadata is unavailable.
 */
export function estimateWordTimings(text, startOffsetSec, totalDurationSec) {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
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

/**
 * Single attempt at Microsoft Edge Neural TTS.
 */
async function tryEdgeTTS(spokenText, displayText, replacements, voice, outAbsPath, prosody) {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 12000, synthesisTimeoutMs: 25000 });
  const tmpDir = path.join(
    path.dirname(outAbsPath),
    `_tmp_${path.basename(outAbsPath, ".mp3")}_${Date.now()}`
  );
  fs.mkdirSync(tmpDir, { recursive: true });

  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, {
      wordBoundaryEnabled: true,
      sentenceBoundaryEnabled: false,
    });

    const { audioFilePath, metadataFilePath } = await tts.toFile(tmpDir, spokenText, prosody);
    if (!audioFilePath || !fs.existsSync(audioFilePath)) {
      throw new Error("Edge TTS did not write audio file");
    }

    const stats = fs.statSync(audioFilePath);
    if (stats.size < MIN_AUDIO_BYTES) {
      throw new Error(`Audio file too small (${stats.size} bytes)`);
    }

    fs.copyFileSync(audioFilePath, outAbsPath);

    const rawWords = [];
    if (metadataFilePath && fs.existsSync(metadataFilePath)) {
      const metaJson = JSON.parse(fs.readFileSync(metadataFilePath, "utf8"));
      const items = metaJson?.Metadata ?? (Array.isArray(metaJson) ? metaJson : []);
      for (const item of items) {
        if (item?.Type === "WordBoundary" && item?.Data?.text?.Text) {
          const startSec = Number(item.Data.Offset) / 10_000_000;
          const durSec = Number(item.Data.Duration) / 10_000_000;
          rawWords.push({
            text: item.Data.text.Text,
            startSec,
            endSec: startSec + durSec,
          });
        }
      }
    }

    const probe = probeMediaInfo(outAbsPath);
    const byteDurationSec = stats.size / 12000;
    const probedDur = probe.ok && probe.durationSec > 0.5 ? probe.durationSec : byteDurationSec;
    const lastWordEnd = rawWords.length > 0 ? rawWords[rawWords.length - 1].endSec : 0;
    const durationSec = Math.max(probedDur, lastWordEnd + 0.12, 1.4);

    if (probe.ok && !probe.hasAudio) {
      throw new Error("Synthesized MP3 failed ffprobe audio stream verification");
    }

    const expectedWordCount = spokenText.trim().split(/\s+/).filter(Boolean).length;
    const wordsReliable =
      rawWords.length >= Math.max(1, Math.floor(expectedWordCount * 0.7));

    const captionWords = wordsReliable
      ? restoreDisplayWords(rawWords, replacements)
      : estimateWordTimings(displayText, 0, durationSec);

    return {
      provider: `edge-tts (${voice})`,
      durationSec,
      words: sanitizeWordTimings(captionWords),
    };
  } finally {
    try {
      tts.close();
    } catch {
      // ignore
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

/**
 * Offline macOS `say` + `afconvert` (AAC/M4A) failsafe so audio NEVER silently drops.
 */
function tryMacSayFallback(spokenText, displayText, outAbsPath, relPublicPath) {
  if (process.platform !== "darwin" || !fs.existsSync("/usr/bin/say")) {
    throw new Error("Offline macOS `say` fallback unavailable on this platform");
  }
  const m4aAbsPath = outAbsPath.replace(/\.mp3$/i, ".m4a");
  const m4aRelPath = relPublicPath.replace(/\.mp3$/i, ".m4a");
  const tmpAiff = `${m4aAbsPath}.aiff`;
  try {
    execFileSync("/usr/bin/say", ["-r", "185", "-o", tmpAiff, spokenText], { timeout: 25000 });
    execFileSync(
      "/usr/bin/afconvert",
      ["-f", "m4af", "-d", "aac", tmpAiff, m4aAbsPath],
      { stdio: "ignore", timeout: 25000 }
    );
    const stats = fs.statSync(m4aAbsPath);
    if (stats.size < MIN_AUDIO_BYTES) {
      throw new Error("macOS say fallback produced empty M4A");
    }
    const probe = probeMediaInfo(m4aAbsPath);
    const durationSec = probe.ok && probe.durationSec > 0.5 ? probe.durationSec : stats.size / 16000;
    return {
      provider: "macos-say-fallback",
      durationSec,
      audioFile: m4aRelPath,
      absAudioPath: m4aAbsPath,
      words: sanitizeWordTimings(estimateWordTimings(displayText, 0, durationSec)),
    };
  } finally {
    fs.rmSync(tmpAiff, { force: true });
  }
}

/**
 * Optional plug-in cloud TTS providers (enabled only if user sets TTS_PROVIDER + API key).
 * Default remains 100% free Microsoft Edge Neural TTS.
 */
async function tryElevenLabsTTS(spokenText, displayText, outAbsPath) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new Error("Missing ELEVENLABS_API_KEY");
  const voiceId = process.env.ELEVENLABS_VOICE_ID || "pNInz6obpgDQGcFmaJgB"; // Adam
  const modelId = process.env.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2";
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
    },
    body: JSON.stringify({
      text: spokenText,
      model_id: modelId,
      voice_settings: { stability: 0.42, similarity_boost: 0.78 },
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`ElevenLabs HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outAbsPath, buf);
  const probe = probeMediaInfo(outAbsPath);
  const durationSec = probe.ok && probe.durationSec > 0.5 ? probe.durationSec : buf.length / 16000;
  return {
    provider: `elevenlabs (${modelId})`,
    durationSec,
    words: sanitizeWordTimings(estimateWordTimings(displayText, 0, durationSec)),
  };
}

async function tryOpenAITTS(spokenText, displayText, outAbsPath, sceneType) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Missing OPENAI_API_KEY");
  const voice = process.env.OPENAI_TTS_VOICE || "ash";
  const toneHint =
    sceneType === "hook" || sceneType === "interview-hook"
      ? "Speak like a sharp, energetic senior engineer delivering a surprising hook."
      : "Speak clearly, conversationally, and briskly like a top tech YouTuber.";
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini-tts",
      voice,
      input: spokenText,
      instructions: toneHint,
      response_format: "mp3",
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`OpenAI TTS HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outAbsPath, buf);
  const probe = probeMediaInfo(outAbsPath);
  const durationSec = probe.ok && probe.durationSec > 0.5 ? probe.durationSec : buf.length / 16000;
  return {
    provider: `openai (${voice})`,
    durationSec,
    words: sanitizeWordTimings(estimateWordTimings(displayText, 0, durationSec)),
  };
}

/**
 * Synthesize a single scene with pronunciation normalization, optional paid TTS provider,
 * exponential backoff retries, voice failover, offline macOS failsafe, and strict verification.
 */
async function synthesizeSceneReliable(
  rawDisplayText,
  customPronunciations,
  primaryVoice,
  outAbsPath,
  relPublicPath,
  prosody,
  sceneType = "default"
) {
  const provider = (process.env.TTS_PROVIDER || "auto").toLowerCase();

  // Tier 1: ElevenLabs (exact IPA via /ipa/ from master lexicon)
  if (
    (provider === "auto" || provider === "elevenlabs") &&
    process.env.ELEVENLABS_API_KEY
  ) {
    try {
      const prep = prepareSpeechText(rawDisplayText, customPronunciations, { engine: "elevenlabs" });
      const res = await tryElevenLabsTTS(prep.spokenText, prep.displayText, outAbsPath);
      return { ...res, audioFile: relPublicPath, absAudioPath: outAbsPath };
    } catch {
      process.stdout.write(`[elevenlabs->fallback] `);
    }
  }

  // Optional OpenAI TTS if explicitly chosen
  if (provider === "openai" && process.env.OPENAI_API_KEY) {
    try {
      const prep = prepareSpeechText(rawDisplayText, customPronunciations, { engine: "respell" });
      const res = await tryOpenAITTS(prep.spokenText, prep.displayText, outAbsPath, sceneType);
      return { ...res, audioFile: relPublicPath, absAudioPath: outAbsPath };
    } catch {
      process.stdout.write(`[openai->fallback] `);
    }
  }

  // Tier 2: Unlimited free hyper-realistic Kokoro-82M (exact inline IPA via [word](/phonemes/)!)
  if (provider === "auto" || provider === "kokoro" || provider === "elevenlabs") {
    try {
      const prep = prepareSpeechText(rawDisplayText, customPronunciations, { engine: "kokoro" });
      const res = await tryKokoroTTS(prep.spokenText, prep.displayText, outAbsPath, sceneType);
      return { ...res, audioFile: relPublicPath, absAudioPath: outAbsPath };
    } catch {
      process.stdout.write(`[kokoro->edge] `);
    }
  }

  // Tier 3: Microsoft Edge Neural TTS (respelling + WordBoundary restoration) -> Offline macOS say
  const { spokenText, displayText, replacements } = prepareSpeechText(
    rawDisplayText,
    customPronunciations,
    { engine: "respell" }
  );
  const secondaryVoice =
    FALLBACK_VOICES.find((v) => v !== primaryVoice) || "en-US-AndrewNeural";
  const tertiaryVoice =
    FALLBACK_VOICES.find((v) => v !== primaryVoice && v !== secondaryVoice) || "en-US-AvaNeural";

  const attempts = [
    { voice: primaryVoice, waitMs: 0 },
    { voice: primaryVoice, waitMs: 1000 },
    { voice: primaryVoice, waitMs: 2200 },
    { voice: secondaryVoice, waitMs: 3200 },
    { voice: tertiaryVoice, waitMs: 4200 },
  ];

  let lastError;
  for (let i = 0; i < attempts.length; i++) {
    const { voice, waitMs } = attempts[i];
    if (waitMs > 0) {
      await sleep(waitMs + Math.floor(Math.random() * 250));
    }
    try {
      const res = await tryEdgeTTS(
        spokenText,
        displayText,
        replacements,
        voice,
        outAbsPath,
        prosody
      );
      return { ...res, audioFile: relPublicPath, absAudioPath: outAbsPath };
    } catch (err) {
      lastError = err;
      process.stdout.write(`[retry ${i + 1}/${attempts.length}] `);
    }
  }

  // Last-resort offline failsafe so audio is NEVER dropped
  try {
    process.stdout.write("[offline-tts] ");
    return tryMacSayFallback(spokenText, displayText, outAbsPath, relPublicPath);
  } catch (fallbackErr) {
    throw new Error(
      `All TTS providers failed. Edge: ${lastError?.message}; Offline: ${fallbackErr.message}`
    );
  }
}

async function main() {
  const inputArg = process.argv[2] || "topics/load-balancer.json";
  const topicPath = path.isAbsolute(inputArg) ? inputArg : path.resolve(ROOT, inputArg);

  if (!fs.existsSync(topicPath)) {
    console.error(`❌ Topic file not found: ${topicPath}`);
    process.exit(1);
  }

  const script = JSON.parse(fs.readFileSync(topicPath, "utf8"));
  if (!script.channelHandle) script.channelHandle = DEFAULT_BRAND_HANDLE;

  // 1. Pre-render validation gate
  const validation = validateScript(script);
  for (const w of validation.warnings) console.warn(`⚠️  ${w}`);
  if (!validation.ok) {
    console.error("\n❌ Script validation failed — fix these errors before rendering:");
    for (const e of validation.errors) console.error(`   • ${e}`);
    process.exit(1);
  }

  const voice = script.voice || "en-US-BrianMultilingualNeural";
  const slug = script.id || path.basename(topicPath, ".json");
  const complexity = script.complexity || "medium";
  const profile = COMPLEXITY_PROFILES[complexity] || COMPLEXITY_PROFILES.medium;
  const resolvedPreset = resolveVisualPreset(script);

  console.log(`\n🎬 Generating "${script.title}" (${script.scenes.length} scenes)`);
  console.log(`🏷️  Brand:      ${script.channelHandle}`);
  console.log(`🎨 Preset:     ${resolvedPreset} | Complexity: ${complexity} (${profile.label})`);
  console.log(`🎙️  Voice:      ${voice}`);

  const audioDir = path.join(ROOT, "public", "audio", slug);
  fs.rmSync(audioDir, { recursive: true, force: true });
  fs.mkdirSync(audioDir, { recursive: true });

  const sceneTimings = [];
  const allWords = [];
  let cursorFrames = 0;

  // 2. Synthesize every scene with retries + verification (zero silent scenes allowed!)
  for (let i = 0; i < script.scenes.length; i++) {
    const scene = script.scenes[i];
    const filename = `scene-${i}.mp3`;
    const absPath = path.join(audioDir, filename);
    const relPublicPath = `audio/${slug}/${filename}`;

    if (i > 0) await sleep(450); // Polite pacing prevents Edge TTS WebSocket drops

    process.stdout.write(`   • Scene ${i + 1}/${script.scenes.length} (${scene.type})... `);
    const prosody = getSceneProsody(scene.type);
    const result = await synthesizeSceneReliable(
      scene.narration,
      script.pronunciations,
      voice,
      absPath,
      relPublicPath,
      prosody,
      scene.type
    );
    console.log(`${result.durationSec.toFixed(2)}s [${result.provider}]`);

    // Hard verification that audio file exists on disk
    const verifiedAudioPath = result.absAudioPath || absPath;
    if (!fs.existsSync(verifiedAudioPath) || fs.statSync(verifiedAudioPath).size < MIN_AUDIO_BYTES) {
      throw new Error(`Audio verification failed for scene ${i + 1}: missing or empty audio`);
    }

    const startSec = cursorFrames / FPS;
    const durationInFrames = Math.ceil((result.durationSec + profile.sceneGapSec) * FPS);

    sceneTimings.push({
      startFrame: cursorFrames,
      durationInFrames,
      audioFile: result.audioFile,
    });

    for (const w of result.words) {
      allWords.push({
        text: w.text,
        startSec: Number((startSec + w.startSec).toFixed(3)),
        endSec: Number((startSec + w.endSec).toFixed(3)),
      });
    }

    cursorFrames += durationInFrames;
  }

  // 3. Sanitize & verify captions before rendering
  const cleanWords = sanitizeWordTimings(allWords);
  const phrases = groupCaptionPhrases(cleanWords);
  const captionCheck = validateCaptionIntegrity(cleanWords, phrases);
  if (!captionCheck.ok) {
    console.error("\n❌ Caption integrity check failed:");
    for (const e of captionCheck.errors) console.error(`   • ${e}`);
    process.exit(1);
  }

  const totalDurationInFrames = Math.max(30, cursorFrames + Math.round(0.45 * FPS));
  const totalSec = totalDurationInFrames / FPS;
  console.log(
    `⏱️  Total duration: ${totalSec.toFixed(1)}s (${totalDurationInFrames} frames) | Captions: ${phrases.length} phrases verified`
  );
  if (totalSec < MIN_TARGET_DURATION_SEC || totalSec > MAX_TARGET_DURATION_SEC) {
    console.warn(
      `⚠️  Duration ${totalSec.toFixed(1)}s is outside target window (${MIN_TARGET_DURATION_SEC}s–${MAX_TARGET_DURATION_SEC}s).`
    );
  }

  const sfxFile = ensureStudioSfx();

  const inputProps = {
    script,
    sfxFile,
    sceneTimings,
    words: cleanWords,
    totalDurationInFrames,
    resolvedPreset,
  };

  // 4. Bundle & Render
  console.log("📦 Bundling Remotion project...");
  const bundleLocation = await bundle({
    entryPoint: path.join(ROOT, "src", "index.ts"),
    webpackOverride: (config) => config,
  });

  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: "TechShort",
    inputProps,
  });

  const outDir = path.join(ROOT, "out");
  fs.mkdirSync(outDir, { recursive: true });
  const outMp4 = path.join(outDir, `${slug}.mp4`);

  console.log(`🎥 Rendering 1080×1920 MP4 -> ${outMp4}`);
  await renderMedia({
    composition,
    serveUrl: bundleLocation,
    codec: "h264",
    outputLocation: outMp4,
    inputProps,
    onProgress: ({ progress }) => {
      const pct = Math.round(progress * 100);
      process.stdout.write(`\r   Rendering: ${pct}%`);
    },
  });
  console.log("\n");

  // 4b. Broadcast -14 LUFS loudness mastering (lossless video copy)
  masterAudioLoudness(outMp4);

  // 5. Post-render MP4 verification gate
  const mp4Info = probeMediaInfo(outMp4);
  if (mp4Info.ok) {
    if (!mp4Info.hasVideo || !mp4Info.hasAudio) {
      throw new Error(
        `Rendered MP4 failed stream verification (video=${mp4Info.hasVideo}, audio=${mp4Info.hasAudio})`
      );
    }
    const audioDrift = Math.abs(mp4Info.durationSec - mp4Info.audioDurationSec);
    if (audioDrift > 2.5) {
      throw new Error(
        `Rendered MP4 audio/video duration mismatch (video=${mp4Info.durationSec.toFixed(1)}s, audio=${mp4Info.audioDurationSec.toFixed(1)}s)`
      );
    }
    console.log(
      `🔎 Verified MP4: video+audio intact (${mp4Info.durationSec.toFixed(1)}s, drift ${audioDrift.toFixed(2)}s)`
    );
  }

  // 6. Write synchronized SRT subtitles
  const srtFile = path.join(outDir, `${slug}.srt`);
  fs.writeFileSync(srtFile, buildSrt(cleanWords), "utf8");

  // 7. Write world-class social packaging (Instagram MCQ Caption + Pinned Comment + YouTube Shorts)
  const postFile = path.join(outDir, `${slug}_post.txt`);
  const altHooks = (script.social?.alternativeHooks || [])
    .map((h, i) => `  ${i + 1}. ${h}`)
    .join("\n");

  const interviewScene = script.scenes.find((s) => s.type === "interview-hook");
  const mcqBlock = interviewScene
    ? [
        `Quick Check: ${interviewScene.question}`,
        ...(interviewScene.options || []).map((o) => `${o.key}) ${o.text}`),
        `Drop A, B, or C below — full explanation is in the pinned comment!`,
      ].join("\n")
    : "";

  const rawCaption = script.social?.caption || "";
  const instaCaptionWithMcq = [
    rawCaption,
    mcqBlock && !rawCaption.includes("A)") ? `\n${mcqBlock}` : "",
    (script.social?.hashtags || []).length ? `\n${(script.social?.hashtags || []).join(" ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const pollBlock = script.social?.poll
    ? [
        `Poll Question: ${script.social.poll.question}`,
        ...(script.social.poll.options || []).map((o, i) => `  • Option ${i + 1}: ${o}`),
      ].join("\n")
    : "  (none)";

  const postText = [
    `=== CONTENT INFO (${script.channelHandle}) ===`,
    `Title: ${script.title}`,
    `Category: ${script.category || "Technology"}`,
    `Complexity: ${complexity} | Visual Preset: ${resolvedPreset}`,
    `Duration: ${totalSec.toFixed(1)}s`,
    `Learning Objective: ${script.learningObjective || ""}`,
    ``,
    `=== INSTAGRAM REELS CAPTION (WITH MCQ — COPY & PASTE) ===`,
    instaCaptionWithMcq,
    ``,
    `=== FIRST PINNED COMMENT (EXPLAINS THE MCQ ANSWER — POST IMMEDIATELY) ===`,
    script.social?.pinnedComment || "(none)",
    ``,
    `=== YOUTUBE SHORTS ===`,
    `Title: ${script.social?.youtubeTitle || script.title}`,
    `Thumbnail Text: ${script.social?.thumbnailText || ""}`,
    `Description:`,
    script.social?.youtubeDescription || rawCaption,
    ``,
    `=== OPTIONAL POLL ===`,
    pollBlock,
    ``,
    `=== ALTERNATIVE HOOKS ===`,
    altHooks || "  (none)",
    ``,
  ].join("\n");
  fs.writeFileSync(postFile, postText, "utf8");

  // 8. Machine-readable metadata for cloud automation (GitHub Actions -> Gmail/Drive)
  const resultMetaFile = path.join(outDir, `${slug}_result.json`);
  fs.writeFileSync(
    resultMetaFile,
    JSON.stringify(
      {
        id: slug,
        title: script.title,
        category: script.category || "Technology",
        complexity,
        visualPreset: resolvedPreset,
        durationSec: Number(totalSec.toFixed(1)),
        mp4Path: outMp4,
        srtPath: srtFile,
        postPath: postFile,
        instagramCaption: instaCaptionWithMcq,
        pinnedComment: script.social?.pinnedComment || "",
        youtubeTitle: script.social?.youtubeTitle || script.title,
        youtubeDescription: script.social?.youtubeDescription || rawCaption,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  console.log(`✅ Done!`);
  console.log(`   Video:     ${outMp4}`);
  console.log(`   Subtitles: ${srtFile}`);
  console.log(`   Post copy: ${postFile}\n`);
}

main().catch((err) => {
  console.error("\n❌ Render failed:", err.message || err);
  process.exit(1);
});
