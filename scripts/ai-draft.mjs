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

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const UNAVAILABLE_STATUSES = new Set([400, 404]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

function sanitizeSlug(raw, fallback = "stacktheory-topic") {
  const clean = String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return clean || `${fallback}-${Date.now()}`;
}

/**
 * Query Google's ListModels API to discover every live generateContent-capable
 * Gemini model available to this API key (Flash models prioritized first).
 */
async function discoverLiveModels() {
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return [];
    const data = await res.json();
    const candidates = (data.models || [])
      .filter(
        (m) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes("generateContent") &&
          /gemini/i.test(m.name) &&
          !/tts|audio|image|embedding|vision|live|robotics|computer-use/i.test(m.name)
      )
      .map((m) => m.name.replace(/^models\//, ""));

    const flash = candidates.filter((m) => /flash/i.test(m)).sort().reverse();
    const others = candidates.filter((m) => !/flash/i.test(m)).sort().reverse();
    return [...flash, ...others];
  } catch {
    return [];
  }
}

/**
 * Call a single Gemini model with retry + exponential backoff on transient
 * 429/500/502/503/504 errors and network timeouts.
 */
async function callSingleModelWithRetries(model, systemPrompt, userPrompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
  const body = JSON.stringify({
    system_instruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.75,
      responseMimeType: "application/json",
    },
  });

  const maxTransientAttempts = 3;
  let lastTransientErr;

  for (let t = 1; t <= maxTransientAttempts; t++) {
    let res;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(45000),
      });
    } catch (netErr) {
      lastTransientErr = new Error(`Network/timeout (${model}): ${netErr.message}`);
      if (t < maxTransientAttempts) {
        const waitMs = t * 2500;
        console.warn(`   ⚠️  ${lastTransientErr.message} — retrying in ${waitMs / 1000}s...`);
        await sleep(waitMs);
        continue;
      }
      return { ok: false, tryNextModel: true, error: lastTransientErr };
    }

    if (res.status === 401 || res.status === 403) {
      const errBody = await res.text();
      return {
        ok: false,
        fatal: true,
        error: new Error(`Invalid GEMINI_API_KEY (HTTP ${res.status}): ${errBody.slice(0, 300)}`),
      };
    }

    if (UNAVAILABLE_STATUSES.has(res.status)) {
      const errBody = await res.text();
      return {
        ok: false,
        tryNextModel: true,
        error: new Error(`Model "${model}" unavailable (HTTP ${res.status}): ${errBody.slice(0, 220)}`),
      };
    }

    if (RETRYABLE_STATUSES.has(res.status)) {
      const errBody = await res.text();
      lastTransientErr = new Error(
        `Model "${model}" overloaded/transient (HTTP ${res.status}): ${errBody.slice(0, 220)}`
      );
      if (t < maxTransientAttempts) {
        const waitMs = t * 3000 + Math.floor(Math.random() * 600);
        console.warn(
          `   ⚠️  ${model} returned HTTP ${res.status} (high demand) — retry ${t}/${maxTransientAttempts - 1} in ${(waitMs / 1000).toFixed(1)}s...`
        );
        await sleep(waitMs);
        continue;
      }
      return { ok: false, tryNextModel: true, error: lastTransientErr };
    }

    if (!res.ok) {
      const errBody = await res.text();
      return {
        ok: false,
        tryNextModel: true,
        error: new Error(`Gemini API HTTP ${res.status} (${model}): ${errBody.slice(0, 300)}`),
      };
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      return {
        ok: false,
        tryNextModel: true,
        error: new Error(`Gemini (${model}) returned empty content`),
      };
    }

    return { ok: true, model, text: stripJsonFences(text) };
  }

  return { ok: false, tryNextModel: true, error: lastTransientErr };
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

    const outcome = await callSingleModelWithRetries(model, systemPrompt, userPrompt);
    if (outcome.ok) {
      console.log(`   ✓ Succeeded with model: ${outcome.model}`);
      return outcome.text;
    }

    if (outcome.fatal) {
      throw outcome.error;
    }

    lastErr = outcome.error;
    console.warn(`   ↳ Falling back from "${model}": ${outcome.error?.message}`);

    if (!discovered && queue.length === 0) {
      discovered = true;
      const live = await discoverLiveModels();
      const fresh = live.filter((m) => !tried.has(m));
      if (fresh.length > 0) {
        console.log(`   🔎 Discovered live fallback models: ${fresh.slice(0, 5).join(", ")}`);
        queue.push(...fresh.slice(0, 6));
      }
    }
  }

  throw lastErr || new Error("All Gemini models failed or are temporarily overloaded.");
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
      `Pick ONE fresh, high-engagement, viral-worthy engineering topic for @_stacktheory (System Design, Backend, Databases, Distributed Systems, AI Infrastructure, or Networking).`,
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

    // Enforce safe slug & consistent @_stacktheory branding
    parsed.id = sanitizeSlug(parsed.id || parsed.title);
    parsed.channelHandle = "@_stacktheory";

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
