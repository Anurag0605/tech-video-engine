import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateScript } from "./validate.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const TOPICS_DIR = path.join(ROOT, "topics");
const PENDING_FILE = path.join(TOPICS_DIR, "pending.json");

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODELS = [
  process.env.GEMINI_MODEL,
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-flash-latest",
].filter(Boolean);

/**
 * Extract the master studio prompt inside the ```text ... ``` block in GEMINI_PROMPT.md.
 */
function loadMasterPrompt() {
  const raw = fs.readFileSync(path.join(ROOT, "GEMINI_PROMPT.md"), "utf8");
  const match = raw.match(/```text\n([\s\S]*?)```/);
  return match ? match[1].trim() : raw;
}

/**
 * Collect titles & IDs of all past topics so Gemini never repeats them.
 */
function listPastTopics() {
  if (!fs.existsSync(TOPICS_DIR)) return [];
  return fs
    .readdirSync(TOPICS_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(TOPICS_DIR, f), "utf8"));
        return `${data.title || f} (${data.id || f})`;
      } catch {
        return f;
      }
    });
}

function stripJsonFences(text) {
  return String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

async function discoverLiveFlashModels() {
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    const models = (data.models || [])
      .filter(
        (m) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes("generateContent") &&
          /gemini/i.test(m.name) &&
          /flash/i.test(m.name) &&
          !/tts|audio|image|embedding|vision|live/i.test(m.name)
      )
      .map((m) => m.name.replace(/^models\//, ""))
      .sort()
      .reverse();
    return models;
  } catch {
    return [];
  }
}

async function callGemini(systemPrompt, userPrompt) {
  if (!GEMINI_API_KEY) {
    throw new Error("Missing GEMINI_API_KEY environment variable.");
  }

  const tried = new Set();
  const queue = [...GEMINI_MODELS];
  let discovered = false;
  let lastErr;

  while (queue.length > 0) {
    const model = queue.shift();
    if (!model || tried.has(model)) continue;
    tried.add(model);

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.75,
          responseMimeType: "application/json",
        },
      }),
    });

    if (res.status === 404 || res.status === 400) {
      const errBody = await res.text();
      console.warn(`   ⚠️  Model "${model}" unavailable (HTTP ${res.status}), trying next fallback...`);
      lastErr = new Error(`Gemini API HTTP ${res.status} (${model}): ${errBody.slice(0, 300)}`);
      if (!discovered && queue.length === 0) {
        discovered = true;
        const live = await discoverLiveFlashModels();
        if (live.length > 0) {
          console.log(`   🔎 Discovered live models for this key: ${live.slice(0, 4).join(", ")}`);
          queue.push(...live);
        }
      }
      continue;
    }

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Gemini API HTTP ${res.status} (${model}): ${errBody.slice(0, 400)}`);
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error(`Gemini (${model}) returned empty content: ${JSON.stringify(data).slice(0, 300)}`);
    }
    console.log(`   ✓ Succeeded with model: ${model}`);
    return stripJsonFences(text);
  }

  throw lastErr || new Error("No available Gemini model succeeded.");
}

async function main() {
  const mode = (process.env.ACTION_MODE || process.argv[2] || "propose").toLowerCase();
  const customPrompt = (process.env.CUSTOM_PROMPT || process.argv[3] || "").trim();

  const systemPrompt = loadMasterPrompt();
  const pastTopics = listPastTopics();

  let userPrompt;
  if (mode === "custom" && customPrompt) {
    let previousPending = "";
    if (fs.existsSync(PENDING_FILE)) {
      previousPending = `\n\nPREVIOUS PENDING DRAFT (only reference this if the user is asking to tweak it; otherwise create a fresh topic):\n${fs.readFileSync(PENDING_FILE, "utf8").slice(0, 3500)}`;
    }
    userPrompt = [
      `USER INSTRUCTION FROM EMAIL:`,
      customPrompt,
      ``,
      `Avoid repeating these already-published topics unless the user explicitly asked for one:`,
      pastTopics.map((t) => `- ${t}`).join("\n") || "(none)",
      previousPending,
      ``,
      `Output ONLY the single valid JSON object matching the schema.`,
    ].join("\n");
  } else {
    userPrompt = [
      `Pick ONE fresh, high-engagement, viral-worthy engineering topic for @stacktheory (System Design, Backend, Databases, Distributed Systems, AI Infrastructure, or Networking).`,
      `DO NOT repeat any of these previous or rejected topics:`,
      pastTopics.map((t) => `- ${t}`).join("\n") || "(none)",
      ``,
      `Make sure visualPreset is "auto" (or a varied preset), pick a fresh Story Blueprint, include exact "cue" words on every timeline/compare/deep-dive item, put the A/B/C MCQ inside social.caption, and explain the answer + trap in social.pinnedComment.`,
      `Output ONLY the single valid JSON object matching the schema.`,
    ].join("\n");
  }

  let lastErrors = [];
  let validJson = null;

  for (let attempt = 1; attempt <= 3; attempt++) {
    const retryHint =
      lastErrors.length > 0
        ? `\n\nYour previous JSON failed validation with these errors — FIX ALL OF THEM:\n${lastErrors.map((e) => `- ${e}`).join("\n")}`
        : "";

    console.log(`🤖 Calling Gemini (${GEMINI_MODELS[0]}) [attempt ${attempt}/3, mode=${mode}]...`);
    const rawText = await callGemini(systemPrompt, userPrompt + retryHint);

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (err) {
      lastErrors = [`Invalid JSON syntax: ${err.message}`];
      console.warn(`   ⚠️  JSON parse failed: ${err.message}`);
      continue;
    }

    const check = validateScript(parsed);
    if (check.ok) {
      validJson = parsed;
      console.log(
        `✅ Valid draft generated: "${parsed.title}" (${check.stats.sceneCount} scenes, ~${check.stats.estDurationSec}s)`
      );
      break;
    }

    lastErrors = check.errors;
    console.warn(`   ⚠️  Validation errors: ${check.errors.join("; ")}`);
  }

  if (!validJson) {
    throw new Error(`Failed to generate a valid script after 3 attempts: ${lastErrors.join("; ")}`);
  }

  fs.mkdirSync(TOPICS_DIR, { recursive: true });
  fs.writeFileSync(PENDING_FILE, JSON.stringify(validJson, null, 2) + "\n", "utf8");
  console.log(`💾 Saved pending draft -> ${PENDING_FILE}`);
}

main().catch((err) => {
  console.error("❌ AI draft failed:", err.message || err);
  process.exit(1);
});
