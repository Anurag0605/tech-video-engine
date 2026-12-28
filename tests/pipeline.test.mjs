import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  ALL_PRESET_NAMES,
  DEFAULT_BRAND_HANDLE,
  resolveVisualPreset,
  VISUAL_PRESETS,
} from "../src/types.ts";
import {
  buildSrt,
  formatSrtTime,
  groupCaptionPhrases,
  MAX_WORDS_PER_PHRASE,
  sanitizeWordTimings,
} from "../src/utils/captions.ts";
import {
  validateCaptionIntegrity,
  validateScript,
} from "../scripts/validate.mjs";
import {
  findUnmappedAcronyms,
  prepareSpeechText,
  restoreDisplayWords,
} from "../scripts/pronunciation.mjs";
import { layoutArchitectureNodes } from "../src/utils/diagramLayout.ts";
import { tokenizeCodeLine } from "../src/utils/syntaxHighlight.ts";
import {
  buildItemCueCandidates,
  findSpeechCueSec,
  resolveSequentialCues,
  tokenMatches,
} from "../src/utils/speechSync.ts";

const wordsFrom = (narration, step = 0.3) =>
  narration.split(/\s+/).map((text, i) => ({
    text,
    startSec: Number((i * step).toFixed(3)),
    endSec: Number((i * step + step * 0.9).toFixed(3)),
  }));

const TOPICS_DIR = path.resolve(process.cwd(), "topics");

test("sanitizeWordTimings enforces monotonic non-overlapping positive durations", () => {
  const dirty = [
    { text: "  One ", startSec: 0.5, endSec: 0.4 },
    { text: "", startSec: 0.6, endSec: 0.8 },
    { text: "spike", startSec: 0.3, endSec: 0.7 },
    { text: "crashes", startSec: 0.65, endSec: 1.0 },
  ];
  const clean = sanitizeWordTimings(dirty);
  assert.equal(clean.length, 3);
  for (let i = 0; i < clean.length; i++) {
    assert.ok(clean[i].endSec > clean[i].startSec, "word duration must be positive");
    if (i > 0) {
      assert.ok(
        clean[i].startSec >= clean[i - 1].endSec,
        "words must not overlap"
      );
    }
  }
});

test("groupCaptionPhrases keeps phrases concise, non-overlapping, and lossless", () => {
  const sampleWords = [
    "A", "load", "balancer", "sits", "between", "clients", "and", "your",
    "server", "pool.", "When", "one", "node", "stalls,", "traffic", "routes",
    "around", "it", "automatically."
  ].map((text, idx) => ({
    text,
    startSec: Number((idx * 0.32).toFixed(3)),
    endSec: Number((idx * 0.32 + 0.28).toFixed(3)),
  }));

  const phrases = groupCaptionPhrases(sampleWords);
  assert.ok(phrases.length >= 4, "should split into readable short phrases");

  // Every word must be preserved in order
  const reconstructed = phrases.flatMap((p) => p.words.map((w) => w.text));
  assert.deepEqual(
    reconstructed,
    sampleWords.map((w) => w.text)
  );

  // No phrase exceeds max words and no two phrases overlap
  for (let i = 0; i < phrases.length; i++) {
    assert.ok(phrases[i].words.length <= MAX_WORDS_PER_PHRASE);
    if (i > 0) {
      assert.ok(
        phrases[i].startSec >= phrases[i - 1].endSec,
        `phrase ${i} overlaps previous phrase`
      );
    }
  }

  const integrity = validateCaptionIntegrity(sampleWords, phrases);
  assert.equal(integrity.ok, true, integrity.errors.join("; "));
});

test("buildSrt produces valid SRT timestamp blocks", () => {
  assert.equal(formatSrtTime(0), "00:00:00,000");
  assert.equal(formatSrtTime(65.432), "00:01:05,432");

  const words = [
    { text: "Hello", startSec: 0, endSec: 0.3 },
    { text: "stacktheory.", startSec: 0.32, endSec: 0.8 },
    { text: "Next", startSec: 1.2, endSec: 1.5 },
    { text: "line.", startSec: 1.55, endSec: 1.9 },
  ];
  const srt = buildSrt(words);
  assert.match(srt, /^1\n00:00:00,000 --> 00:00:00,\d{3}\nHello stacktheory\./);
  assert.match(srt, /\n2\n00:00:01,200 --> 00:00:02,\d{3}\nNext line\./);
});

test("resolveVisualPreset picks varied presets and respects explicit choices", () => {
  assert.equal(DEFAULT_BRAND_HANDLE, "@_stacktheory");
  assert.ok(ALL_PRESET_NAMES.length >= 5);

  // Explicit preset respected
  assert.equal(
    resolveVisualPreset({ id: "x", title: "X", visualPreset: "slate-studio" }),
    "slate-studio"
  );

  // Auto mode distributes different topics across multiple presets
  const picked = new Set(
    [
      { id: "load-balancer", title: "Load Balancers" },
      { id: "kafka-vs-rabbitmq", title: "Kafka vs RabbitMQ" },
      { id: "consistent-hashing", title: "Consistent Hashing" },
      { id: "database-indexing", title: "B-Tree Indexes" },
      { id: "rate-limiting", title: "Token Bucket Rate Limiter" },
      { id: "raft-consensus", title: "Raft Consensus" },
      { id: "cdn-edge-caching", title: "How CDNs Work" },
    ].map((s) => resolveVisualPreset({ ...s, visualPreset: "auto" }))
  );
  assert.ok(picked.size >= 3, `expected variety across presets, got only ${[...picked]}`);

  // Theme filtering works when theme is set
  const darkChoice = resolveVisualPreset({ id: "lb", title: "LB", theme: "dark" });
  assert.equal(VISUAL_PRESETS[darkChoice].mode, "dark");
  const lightChoice = resolveVisualPreset({ id: "lb", title: "LB", theme: "light" });
  assert.equal(VISUAL_PRESETS[lightChoice].mode, "light");
});

test("validateScript catches broken architecture coordinates, bad edges, and missing fields", () => {
  const broken = {
    id: "bad-topic",
    title: "Broken",
    social: { youtubeTitle: "x", caption: "x", hashtags: [] },
    scenes: [
      { type: "hook", headline: "Test", narration: "" },
      {
        type: "architecture",
        title: "Diagram",
        narration: "Explains flow.",
        nodes: [
          { id: "a", label: "A", icon: "server", status: "healthy", x: 5, y: 90 },
          { id: "b", label: "B", icon: "invalid-icon", status: "healthy", x: 50, y: 50 },
        ],
        edges: [{ from: "a", to: "missing" }],
      },
      { type: "interview-hook", takeaway: "T", question: "Q", options: [{ key: "A", text: "Only one" }], cta: "Go", narration: "End." },
    ],
  };

  const res = validateScript(broken);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes("missing non-empty narration")));
  assert.ok(res.errors.some((e) => e.includes("out of safe bounds")));
  assert.ok(res.errors.some((e) => e.includes("invalid node icon")));
  assert.ok(res.errors.some((e) => e.includes("unknown node")));
  assert.ok(res.errors.some((e) => e.includes("2 to 3 options")));
});

test("prepareSpeechText rewrites tech terms for TTS and restoreDisplayWords preserves exact captions", () => {
  const narration = "In NGINX, least_conn and max_fails stop 502 errors on p99.";
  const { spokenText, replacements } = prepareSpeechText(narration);

  assert.equal(
    spokenText,
    "In Engine Ex, least connections and max fails stop five oh two errors on P ninety nine."
  );
  assert.equal(replacements.length, 5);

  // Simulate Edge TTS WordBoundary tokens for spokenText
  const spokenTokens = spokenText.split(/\s+/).map((text, idx) => ({
    text,
    startSec: Number((idx * 0.25).toFixed(3)),
    endSec: Number((idx * 0.25 + 0.22).toFixed(3)),
  }));

  const restored = restoreDisplayWords(spokenTokens, replacements);
  assert.equal(
    restored.map((w) => w.text).join(" "),
    "In NGINX, least_conn and max_fails stop 502 errors on p99."
  );

  // Combined timing of "NGINX," should span "Engine" startSec to "X," endSec
  assert.equal(restored[1].text, "NGINX,");
  assert.equal(restored[1].startSec, spokenTokens[1].startSec);
  assert.equal(restored[1].endSec, spokenTokens[2].endSec);
});

test("prepareSpeechText handles plural acronyms, snake_case, Big-O, and leaves normal English untouched", () => {
  const narration =
    "High-scale APIs, CPUs, URLs, RPCs, and keepalive_timeout stay fast in O(log n) while the rest of us rest.";
  const { spokenText, replacements } = prepareSpeechText(narration);

  assert.equal(
    spokenText,
    "High-scale Ay Pee Eyes, C P Use, You Are Ells, R P Sees, and keepalive timeout stay fast in Big O of log N while the rest of us rest."
  );

  // Simulate Edge TTS WordBoundary tokens and verify exact caption restoration
  const spokenTokens = spokenText.split(/\s+/).map((text, idx) => ({
    text,
    startSec: Number((idx * 0.2).toFixed(3)),
    endSec: Number((idx * 0.2 + 0.18).toFixed(3)),
  }));
  const restored = restoreDisplayWords(spokenTokens, replacements);
  assert.equal(restored.map((w) => w.text).join(" "), narration);
});

test("prepareSpeechText pronounces Redis, PostgreSQL, and attached ms cleanly while ignoring bad hyphenated overrides", () => {
  const { spokenText, replacements } = prepareSpeechText(
    "Redis beats PostgreSQL at 0.4ms vs 480ms for API calls.",
    { Redis: "Red-iss", API: "A-P-I" }
  );
  assert.equal(
    spokenText,
    "Reddiss beats Post Gress Cue Ell at 0.4 milliseconds vs 480 milliseconds for Ay Pee Eye calls."
  );
  const tokens = spokenText.split(/\s+/).map((text, idx) => ({
    text,
    startSec: idx * 0.2,
    endSec: idx * 0.2 + 0.18,
  }));
  const restored = restoreDisplayWords(tokens, replacements);
  assert.equal(
    restored.map((w) => w.text).join(" "),
    "Redis beats PostgreSQL at 0.4ms vs 480ms for API calls."
  );
});

test("prepareSpeechText supports per-topic custom pronunciations", () => {
  const { spokenText } = prepareSpeechText("ClickHouse beats old engines.", {
    ClickHouse: "Click House",
  });
  assert.equal(spokenText, "Click House beats old engines.");
});

test("tokenMatches is strict: filler words never trigger cues", () => {
  assert.equal(tokenMatches("at", "dispatch"), false); // the original skipped-step bug
  assert.equal(tokenMatches("a", "fail"), false);
  assert.equal(tokenMatches("it", "split"), false);
  assert.equal(tokenMatches("dispatches", "dispatch"), true);
  assert.equal(tokenMatches("probes", "probe"), true);
  assert.equal(tokenMatches("unhealthy", "health"), true);
  assert.equal(tokenMatches("isolate", "isolated"), true);
});

test("timeline cues are strictly ordered and never skip a step (regression: load balancer)", () => {
  const narration =
    "For every incoming request, it decrypts TLS at the edge, skips unhealthy servers, and dispatches traffic to whichever upstream node has the most headroom.";
  const words = wordsFrom(narration);
  const steps = [
    { title: "TLS Termination", tag: "Edge", detail: "Decrypts HTTPS once at the edge so backend CPUs stay free." },
    { title: "Health Verification", tag: "Probe", detail: "Filters out instances failing active or passive health checks." },
    { title: "Smart Dispatch", tag: "Route", detail: "Picks the upstream server with the fewest active connections." },
  ];
  const sec = (w) => words.find((x) => x.text.replace(/[^a-z]/gi, "").toLowerCase() === w).startSec;

  // Without explicit cues: must still land on the right spoken words, in order
  const auto = resolveSequentialCues(words, steps.map((s) => buildItemCueCandidates(s)), 10, { minDwellSec: 0.5 });
  assert.deepEqual(auto.matched, [true, true, true]);
  assert.equal(auto.starts[1], sec("unhealthy"));
  assert.equal(auto.starts[2], sec("dispatches"));

  // With explicit cues
  const cues = ["decrypts", "skips", "dispatches"];
  const explicit = resolveSequentialCues(
    words,
    steps.map((s, i) => buildItemCueCandidates({ ...s, cue: cues[i] })),
    10,
    { minDwellSec: 0.5 }
  );
  assert.equal(explicit.starts[0], 0);
  assert.equal(explicit.starts[1], sec("skips"));
  assert.equal(explicit.starts[2], sec("dispatches"));
});

test("resolveSequentialCues enforces minimum dwell and fills unmentioned steps", () => {
  const words = wordsFrom("First alpha then beta right away gamma later on we finish strongly.", 0.1);
  const res = resolveSequentialCues(words, [["alpha"], ["beta"], ["zzzunknown"], ["gamma"]], 6, {
    minDwellSec: 1.0,
  });
  assert.equal(res.matched[2], false);
  for (let k = 1; k < res.starts.length; k++) {
    assert.ok(res.starts[k] - res.starts[k - 1] >= 0.999, `step ${k} dwell too short: ${res.starts}`);
  }
  assert.ok(res.starts[3] <= 5.0);
});

test("findSpeechCueSec respects afterSec ordering", () => {
  const words = wordsFrom("cache hit then cache miss");
  const first = findSpeechCueSec(words, ["cache"]);
  const second = findSpeechCueSec(words, ["cache"], first);
  assert.ok(second > first);
});

test("validateScript rejects cues that are not spoken in order", () => {
  const script = JSON.parse(fs.readFileSync(path.join(TOPICS_DIR, "load-balancer.json"), "utf8"));
  const timeline = script.scenes.find((s) => s.type === "timeline");
  timeline.steps[1].cue = "teleports";
  const res = validateScript(script);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes('cue "teleports"')));
});

test("layoutArchitectureNodes converts horizontal 3-node chain into clean vertical layers", () => {
  const nodes = [
    { id: "client", label: "Client", icon: "users", status: "neutral", x: 18, y: 42 },
    { id: "gateway", label: "Gateway", icon: "shield", status: "accent", x: 50, y: 42 },
    { id: "backend", label: "Backend", icon: "server", status: "healthy", x: 82, y: 42 },
  ];
  const edges = [
    { from: "client", to: "gateway", label: "Bursts" },
    { from: "gateway", to: "backend", label: "Throttled" },
  ];
  const positioned = layoutArchitectureNodes(nodes, edges, true);
  assert.equal(positioned[0].layer, 0);
  assert.equal(positioned[1].layer, 1);
  assert.equal(positioned[2].layer, 2);
  assert.ok(positioned[1].y - positioned[0].y >= 20, "layers must have generous vertical spacing");
  assert.ok(positioned[2].y - positioned[1].y >= 20, "layers must have generous vertical spacing");
  assert.equal(positioned[0].x, 50);
  assert.equal(positioned[1].x, 50);
  assert.equal(positioned[2].x, 50);
});

test("tokenizeCodeLine highlights keywords, functions, constants, and numbers", () => {
  const tokens = tokenizeCodeLine("local tokens = math.min(capacity, KEYS[1] + 50)");
  assert.ok(tokens.some((t) => t.text === "local" && t.kind === "keyword"));
  assert.ok(tokens.some((t) => t.text === "min" && t.kind === "fn"));
  assert.ok(tokens.some((t) => t.text === "KEYS" && t.kind === "const"));
  assert.ok(tokens.some((t) => t.text === "50" && t.kind === "number"));
});

test("findUnmappedAcronyms flags unknown acronyms and ignores known ones", () => {
  const unknown = findUnmappedAcronyms("NGINX and eBPF and ZSTD talk to Redis APIs.");
  assert.deepEqual(unknown, ["ZSTD"]);
});

test("prepareSpeechText emits native Kokoro IPA, ElevenLabs IPA, homograph senses, and protects paths", () => {
  const kokoroIpa = prepareSpeechText(
    "Put Redis in front of PostgreSQL, {{record|verb}} logs in /etc/nginx.",
    {},
    { engine: "kokoro-ipa" }
  );
  assert.equal(
    kokoroIpa.spokenText,
    "Put [Redis](/ˈɹɛdɪs/) in front of [PostgreSQL](/ˈpOstɡɹɛs ˌkju ˈɛl/), [record](/ɹɪˈkɔɹd/) logs in /etc/nginx."
  );
  assert.equal(
    kokoroIpa.displayText,
    "Put Redis in front of PostgreSQL, record logs in /etc/nginx."
  );

  // kokoro-js uses clean respelling and pronounces word-acronyms (RAM, MISS, HIT) as whole words
  const kokoroJs = prepareSpeechText("Put Redis in RAM for a HIT, not a MISS in PostgreSQL.", {}, { engine: "kokoro" });
  assert.equal(kokoroJs.spokenText, "Put Reddiss in ram for a hit, not a miss in Post Gress Cue Ell.");

  const el = prepareSpeechText("Redis and {{record|noun}}.", {}, { engine: "elevenlabs" });
  assert.equal(el.spokenText, "/ˈrɛdɪs/ and /ˈrɛkərd/.");
});

test("all topic JSON files in topics/ pass validation cleanly", () => {
  const files = fs.readdirSync(TOPICS_DIR).filter((f) => f.endsWith(".json"));
  assert.ok(files.length > 0, "expected at least one topic JSON");
  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(TOPICS_DIR, file), "utf8"));
    const res = validateScript(raw);
    assert.equal(
      res.ok,
      true,
      `${file} failed validation:\n${res.errors.join("\n")}`
    );
  }
});
