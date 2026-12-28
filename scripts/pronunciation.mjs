import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Master IPA Pronunciation Engine + Engine Adapters (Kokoro IPA, ElevenLabs IPA,
 * Edge/Respell) + Permanent Overrides Memory + Caption Token Restoration.
 *
 * Single source of truth:
 *  - pronunciation/lexicon.json   (124+ curated engineering terms with IPA + respelling)
 *  - pronunciation/senses.json    (homographs: {{record|verb}}, {{live|adj}}, {{read|past}})
 *  - pronunciation/overrides.json (permanent human-approved corrections, committed to git)
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PRON_DIR = path.join(ROOT, "pronunciation");
const LEXICON_PATH = path.join(PRON_DIR, "lexicon.json");
const SENSES_PATH = path.join(PRON_DIR, "senses.json");
const OVERRIDES_PATH = path.join(PRON_DIR, "overrides.json");

const SENSE_RE = /\{\{([^|{}]+)\|([^{}]+)\}\}/g;
const PROTECT_RE = /https?:\/\/\S+|(?<!\w)\/[\w./-]+/g;

const LETTER_PLURAL_MAP = {
  A: "Ays", B: "Bees", C: "Sees", D: "Dees", E: "Ees", F: "Efs", G: "Jees",
  H: "Aitches", I: "Eyes", J: "Jays", K: "Kays", L: "Els", M: "Ems", N: "Ens",
  O: "Ohs", P: "Pees", Q: "Cues", R: "Ars", S: "Esses", T: "Tees", U: "Use",
  V: "Vees", W: "Double Use", X: "Exes", Y: "Whys", Z: "Zees",
};

export function spellPluralAcronym(acronym) {
  const base = acronym.slice(0, -1);
  const letters = base.split("");
  const last = letters.pop();
  return [...letters, LETTER_PLURAL_MAP[last] || `${last}s`].join(" ");
}

/**
 * Convert standard IPA to Kokoro-82M's inline phoneme alphabet.
 * Matches pronunciation_kit's verified kokoro() mapping.
 */
export function toKokoroPhonemes(ipa) {
  let out = String(ipa || "");
  for (const [a, b] of [
    ["eɪ", "A"],
    ["aɪ", "I"],
    ["oʊ", "O"],
    ["aʊ", "W"],
    ["ɔɪ", "Y"],
    ["tʃ", "ʧ"],
    ["dʒ", "ʤ"],
    ["r", "ɹ"],
  ]) {
    out = out.split(a).join(b);
  }
  return out;
}

/**
 * Load master lexicon (lexicon.json + permanent overrides.json).
 * Overrides always take highest priority.
 */
export function loadMasterLexicon() {
  const map = new Map();
  if (fs.existsSync(LEXICON_PATH)) {
    const entries = JSON.parse(fs.readFileSync(LEXICON_PATH, "utf8"));
    for (const e of entries) {
      if (e?.term) map.set(e.term, e);
    }
  }
  if (fs.existsSync(OVERRIDES_PATH)) {
    const overrides = JSON.parse(fs.readFileSync(OVERRIDES_PATH, "utf8"));
    for (const [k, v] of Object.entries(overrides)) {
      if (v?.term || k) map.set(v.term || k, { ...v, term: v.term || k });
    }
  }
  // Ensure lowercase terms also match Capitalized form (e.g. "nginx" / "Nginx", "sharding" / "Sharding")
  for (const [term, entry] of Array.from(map.entries())) {
    if (term === term.toLowerCase()) {
      const cap = term.charAt(0).toUpperCase() + term.slice(1);
      if (!map.has(cap)) map.set(cap, { ...entry, term: cap });
    }
    if (term === "nginx" && !map.has("NGINX")) {
      map.set("NGINX", { ...entry, term: "NGINX" });
    }
  }
  return map;
}

export function loadSenses() {
  if (!fs.existsSync(SENSES_PATH)) return {};
  return JSON.parse(fs.readFileSync(SENSES_PATH, "utf8"));
}

/**
 * Permanently save a human-approved pronunciation correction to pronunciation/overrides.json.
 */
export function approvePronunciation(term, ipa, say, source = "user correction") {
  fs.mkdirSync(PRON_DIR, { recursive: true });
  const data = fs.existsSync(OVERRIDES_PATH)
    ? JSON.parse(fs.readFileSync(OVERRIDES_PATH, "utf8"))
    : {};
  data[term] = {
    term,
    ipa,
    say,
    source,
    status: "approved",
    locale: "en-US",
    reviewed: new Date().toISOString().slice(0, 10),
  };
  fs.writeFileSync(OVERRIDES_PATH, JSON.stringify(data, null, 2) + "\n", "utf8");
  return data[term];
}

// Supplemental respellings for Edge/Kokoro mode (word-pronounced ALL-CAPS acronyms, status codes, units, config keys)
const EDGE_CLEAN_RESPELLINGS = {
  // Word-pronounced ALL-CAPS acronyms (so Kokoro/Edge never spells them letter-by-letter!)
  RAM: "ram",
  ROM: "rom",
  MISS: "miss",
  HIT: "hit",
  REST: "rest",
  ACID: "acid",
  CRUD: "crud",
  RAG: "rag",
  QUIC: "quick",
  CORS: "cores",
  NAT: "nat",
  CAP: "cap",
  BASE: "base",
  SaaS: "sass",

  // Core tech terms
  Redis: "Reddiss",
  PostgreSQL: "Post Gress Cue Ell",
  GraphQL: "Graph Cue Ell",
  NGINX: "Engine Ex",
  nginx: "Engine Ex",
  API: "Ay Pee Eye",
  APIs: "Ay Pee Eyes",
  CLI: "See Ell Eye",
  CLIs: "See Ell Eyes",
  URL: "You Are Ell",
  URLs: "You Are Ells",
  TTL: "Tee Tee Ell",
  TTLs: "Tee Tee Ells",
  TLS: "Tee Ell Ess",
  gRPC: "Jee Are Pee See",
  "502": "five oh two",
  "503": "five oh three",
  "504": "five oh four",
  "429": "four twenty nine",
  "404": "four oh four",
  "403": "four oh three",
  "401": "four oh one",
  p99: "P ninety nine",
  p95: "P ninety five",
  p50: "P fifty",
  "10x": "ten times",
  "10×": "ten times",
  "100x": "one hundred times",
  "100×": "one hundred times",
  "1000x": "one thousand times",
  "1,000×": "one thousand times",
  least_conn: "least connections",
  max_fails: "max fails",
  fail_timeout: "fail timeout",
  "O(1)": "Big O of 1",
  "O(n)": "Big O of N",
  "O(log n)": "Big O of log N",
  "O(n log n)": "Big O of N log N",
  "O(n^2)": "Big O of N squared",
  "req/s": "requests per second",
  "MB/s": "megabytes per second",
  "GB/s": "gigabytes per second",
  ms: "milliseconds",
  "µs": "microseconds",
};

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function appendPluralIpa(ipa) {
  if (!ipa) return ipa;
  const last = ipa[ipa.length - 1];
  if ("szʃʒ".includes(last)) return `${ipa}ɪz`;
  if ("ptkfθ".includes(last)) return `${ipa}s`;
  return `${ipa}z`;
}

function renderForEngine(engine, displayWord, ipa, say) {
  // Note: kokoro-js (ONNX JS) reads [word](/ipa/) literally instead of parsing it like Python misaki,
  // so kokoro uses clean respelling while ElevenLabs v4 uses native /ipa/.
  if (engine === "kokoro-ipa" && ipa) {
    return `[${displayWord}](/${toKokoroPhonemes(ipa)}/)`;
  }
  if (engine === "elevenlabs" && ipa) {
    return `/${ipa}/`;
  }
  return say || displayWord;
}

/**
 * Prepare display script for a specific TTS engine ("kokoro" | "elevenlabs" | "respell").
 * - Protects URLs and file paths (/etc/nginx)
 * - Resolves homograph sense tags {{record|verb}}
 * - Applies master IPA lexicon + permanent overrides (longest-first, whole-word)
 * - Expands attached units (0.4ms, 480ms), unknown plural acronyms, and snake_case keys
 * - Returns { spokenText, displayText, replacements, unknown }
 */
export function prepareSpeechText(narration, customPronunciations = {}, opts = {}) {
  const engine = (opts.engine || "respell").toLowerCase();
  const text = String(narration || "");
  if (!text.trim()) {
    return { spokenText: text, displayText: text, replacements: [], unknown: [] };
  }

  const lex = loadMasterLexicon();
  const senses = loadSenses();
  const displayText = text.replace(SENSE_RE, "$1");

  const customLower = new Map(
    Object.entries(customPronunciations || {})
      .filter(([k, v]) => k && v)
      .map(([k, v]) => [k.toLowerCase(), v])
  );

  // Merge all explicit term keys (longest first, preserving original case for custom keys)
  const explicitKeys = [
    ...Object.keys(customPronunciations || {}).filter((k) => k && customPronunciations[k]),
    ...Array.from(lex.keys()),
    ...Object.keys(EDGE_CLEAN_RESPELLINGS),
  ];
  const uniqueKeys = [...new Set(explicitKeys)].sort((a, b) => b.length - a.length);

  // Build single-pass left-to-right regex:
  // 1. Protected URLs/paths
  // 2. Homograph sense tags {{word|sense}}
  // 3. Explicit lexicon / respelling terms (with optional 's or s plural)
  // 4. Attached ms/µs units (e.g. 0.4ms, 480ms)
  // 5. Unknown ALL-CAPS plural acronyms (e.g. RPCs)
  // 6. snake_case config keys (e.g. keepalive_timeout)
  const parts = [
    `(${PROTECT_RE.source})`,
    `(\\{\\{[^|{}]+\\|[^{}]+\\}\\})`,
    uniqueKeys.length > 0 ? `(?<![A-Za-z0-9_-])(${uniqueKeys.map(escapeRegex).join("|")})('s|s)?(?![A-Za-z0-9_-])` : null,
    `(?<![A-Za-z0-9_])(\\d+(?:\\.\\d+)?(?:ms|µs))(?![A-Za-z0-9_])`,
    `(?<![A-Za-z0-9_])([A-Z]{2,5}s)(?![A-Za-z0-9_])`,
    `(?<![A-Za-z0-9_])([a-zA-Z][a-zA-Z0-9]*(?:_[a-zA-Z0-9]+)+)(?![A-Za-z0-9_])`,
  ].filter(Boolean);

  const masterRe = new RegExp(parts.join("|"), "g");
  const replacements = [];

  const spokenText = text.replace(masterRe, (full, protectedStr, senseTag, termHit, suffix, unitStr, pluralAcro, snakeId) => {
    // 1. Protected URL or file path — leave untouched
    if (protectedStr) return protectedStr;

    // 2. Homograph sense tag {{word|sense}}
    if (senseTag) {
      const m = senseTag.match(/^\{\{([^|{}]+)\|([^{}]+)\}\}$/);
      if (m) {
        const [, word, sense] = m;
        const pair = senses[word.toLowerCase()]?.[sense];
        if (pair) {
          const [ipa, say] = pair;
          const rendered = renderForEngine(engine, word, ipa, say);
          replacements.push({ display: word, spokenTokens: rendered.trim().split(/\s+/) });
          return rendered;
        }
        return word;
      }
      return senseTag;
    }

    // 3. Explicit lexicon / custom / respelling match
    if (termHit) {
      const fullWord = suffix ? `${termHit}${suffix}` : termHit;
      const lower = fullWord.toLowerCase();
      const baseLower = termHit.toLowerCase();

      // Check per-topic custom override (skip malformed hyphenated overrides if we have curated IPA/respelling)
      if (customLower.has(lower)) {
        const cv = customLower.get(lower);
        const hasCurated = lex.has(fullWord) || lex.has(termHit) || Object.prototype.hasOwnProperty.call(EDGE_CLEAN_RESPELLINGS, fullWord);
        if (!(hasCurated && /-/.test(cv))) {
          replacements.push({ display: fullWord, spokenTokens: cv.trim().split(/\s+/) });
          return cv;
        }
      }

      // Check exact or base match in master IPA lexicon
      const entry = lex.get(fullWord) || lex.get(termHit);
      if (entry) {
        const ipa = suffix && !lex.has(fullWord) ? appendPluralIpa(entry.ipa) : entry.ipa;
        let say = EDGE_CLEAN_RESPELLINGS[fullWord];
        if (!say) {
          if (suffix && /^[A-Z]{2,5}s$/.test(fullWord)) {
            say = spellPluralAcronym(fullWord);
          } else {
            const baseSay = EDGE_CLEAN_RESPELLINGS[termHit] || entry.say;
            say = suffix && !lex.has(fullWord) ? `${baseSay}${suffix}` : baseSay;
          }
        }
        const rendered = renderForEngine(engine, fullWord, ipa, say);
        replacements.push({ display: fullWord, spokenTokens: rendered.trim().split(/\s+/) });
        return rendered;
      }

      // Check supplemental respelling table
      const cleanSay = EDGE_CLEAN_RESPELLINGS[fullWord] || EDGE_CLEAN_RESPELLINGS[baseLower];
      if (cleanSay) {
        replacements.push({ display: fullWord, spokenTokens: cleanSay.trim().split(/\s+/) });
        return cleanSay;
      }
      return fullWord;
    }

    // 4. Attached time units (e.g. 0.4ms -> "0.4 milliseconds")
    if (unitStr) {
      const um = unitStr.match(/^(\d+(?:\.\d+)?)(ms|µs)$/i);
      if (um) {
        const spoken = `${um[1]} ${um[2].toLowerCase() === "ms" ? "milliseconds" : "microseconds"}`;
        replacements.push({ display: unitStr, spokenTokens: spoken.split(/\s+/) });
        return spoken;
      }
    }

    // 5. Unknown ALL-CAPS plural acronym
    if (pluralAcro) {
      const spoken = spellPluralAcronym(pluralAcro);
      replacements.push({ display: pluralAcro, spokenTokens: spoken.split(/\s+/) });
      return spoken;
    }

    // 6. Unknown snake_case identifier
    if (snakeId) {
      const spoken = snakeId.replace(/_/g, " ");
      replacements.push({ display: snakeId, spokenTokens: spoken.split(/\s+/) });
      return spoken;
    }

    return full;
  });

  const unknown = findUnmappedAcronyms(displayText, customPronunciations);
  return { spokenText, displayText, replacements, unknown };
}

/**
 * Scan narration for unknown technical acronyms (3–6 uppercase letters) not in
 * the master IPA lexicon or overrides.
 */
export function findUnmappedAcronyms(narration, customPronunciations = {}) {
  const lex = loadMasterLexicon();
  const known = new Set([
    ...Array.from(lex.keys()).map((k) => k.toUpperCase()),
    ...Object.keys(EDGE_CLEAN_RESPELLINGS).map((k) => k.toUpperCase()),
    ...Object.keys(customPronunciations || {}).map((k) => k.toUpperCase()),
    "THE", "AND", "FOR", "NOT", "BUT", "YOU", "ARE", "WHY", "HOW",
    "RAM", "ROM", "CAP", "ACID", "BASE", "CRUD", "REST", "HTTP", "HTTPS", "MISS", "HIT",
  ]);
  const matches = String(narration || "").match(/\b[A-Z]{3,6}s?\b/g) || [];
  const unknown = new Set();
  for (const m of matches) {
    if (known.has(m) || known.has(m.toUpperCase())) continue;
    if (/^[A-Z]{2,5}s$/.test(m)) continue;
    unknown.add(m);
  }
  return [...unknown];
}

/**
 * Restore original technical display spellings in Edge TTS WordBoundary tokens.
 */
export function restoreDisplayWords(rawWords, replacements = []) {
  if (!Array.isArray(rawWords) || rawWords.length === 0 || !replacements.length) {
    return rawWords;
  }

  const result = [];
  let i = 0;
  let repIdx = 0;

  while (i < rawWords.length) {
    let matchedReplacement = false;

    for (let r = repIdx; r < Math.min(replacements.length, repIdx + 3); r++) {
      const rep = replacements[r];
      const len = rep.spokenTokens.length;
      if (len === 0 || i + len > rawWords.length) continue;

      let allMatch = true;
      for (let k = 0; k < len; k++) {
        if (norm(rawWords[i + k].text) !== norm(rep.spokenTokens[k])) {
          allMatch = false;
          break;
        }
      }

      if (allMatch) {
        const firstText = rawWords[i].text;
        const lastText = rawWords[i + len - 1].text;
        const leadingPunct = firstText.match(/^[^A-Za-z0-9]+/)?.[0] || "";
        const trailingPunct = lastText.match(/[^A-Za-z0-9]+$/)?.[0] || "";

        result.push({
          text: `${leadingPunct}${rep.display}${trailingPunct}`,
          startSec: rawWords[i].startSec,
          endSec: rawWords[i + len - 1].endSec,
        });

        i += len;
        repIdx = r + 1;
        matchedReplacement = true;
        break;
      }
    }

    if (!matchedReplacement) {
      result.push(rawWords[i]);
      i += 1;
    }
  }

  return result;
}

// CLI helper: node scripts/pronunciation.mjs approve "Term" "ipa" "say"
const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain && process.argv[2] === "approve") {
  const [, , , term, ipa, say] = process.argv;
  if (!term || !ipa || !say) {
    console.error('Usage: node scripts/pronunciation.mjs approve "Term" "ipa" "say"');
    process.exit(1);
  }
  const saved = approvePronunciation(term, ipa, say);
  console.log("✅ Permanently saved pronunciation override:", saved);
}
