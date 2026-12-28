/**
 * Comprehensive Technical Pronunciation Lexicon + Caption Token Restoration.
 *
 * Guarantees crisp, natural pronunciation for:
 *  1. 100+ curated software engineering, cloud, networking, DB, AI, and DSA terms
 *  2. Plural acronyms (APIs -> "A P Eyes", CPUs -> "C P Use", URLs -> "U R Els",
 *     JWTs -> "J W Tees", LLMs -> "L L Ems", CRDTs -> "C R D Tees", etc.)
 *  3. Any snake_case config/code identifier (least_conn -> "least connections",
 *     max_fails -> "max fails", keepalive_timeout -> "keepalive timeout")
 *  4. Per-topic custom overrides via script.pronunciations
 *
 * Simultaneously restores the authentic technical spelling in burned-in captions
 * and .srt subtitles with exact combined audio timestamps.
 */

const LETTER_PLURAL_MAP = {
  A: "Ays",
  B: "Bees",
  C: "Sees",
  D: "Dees",
  E: "Ees",
  F: "Efs",
  G: "Jees",
  H: "Aitches",
  I: "Eyes",
  J: "Jays",
  K: "Kays",
  L: "Els",
  M: "Ems",
  N: "Ens",
  O: "Ohs",
  P: "Pees",
  Q: "Cues",
  R: "Ars",
  S: "Esses",
  T: "Tees",
  U: "Use",
  V: "Vees",
  W: "Double Use",
  X: "Exes",
  Y: "Whys",
  Z: "Zees",
};

/**
 * Expand any 2–5 letter ALL-CAPS plural acronym (e.g. "APIs", "CPUs", "CRDTs")
 * into unambiguous phonetic words that Edge TTS never mispronounces.
 */
export function spellPluralAcronym(acronym) {
  const base = acronym.slice(0, -1); // strip trailing 's'
  const letters = base.split("");
  const last = letters.pop();
  const pluralLast = LETTER_PLURAL_MAP[last] || `${last}s`;
  return [...letters, pluralLast].join(" ");
}

/**
 * Case-sensitive technical terms (acronyms, short codes, Big-O notation)
 * so ordinary English words like "rest", "cap", "base", "is", "us" are never altered.
 */
export const CASE_SENSITIVE_PRONUNCIATIONS = {
  // Core Web, Networking & Cloud Acronyms
  API: "Ay Pee Eye",
  APIs: "Ay Pee Eyes",
  SDK: "Ess Dee Kay",
  SDKs: "Ess Dee Kays",
  CLI: "See Ell Eye",
  CLIs: "See Ell Eyes",
  URI: "You Are Eye",
  URIs: "You Are Eyes",
  URL: "You Are Ell",
  URLs: "You Are Ells",
  TCP: "Tee See Pee",
  UDP: "You Dee Pee",
  TLS: "Tee Ell Ess",
  mTLS: "mutual Tee Ell Ess",
  SSL: "Ess Ess Ell",
  HTTP: "H T T P",
  HTTPS: "H T T P S",
  DNS: "Dee En Ess",
  CDN: "See Dee En",
  CDNs: "See Dee Ens",
  BGP: "B G P",
  VPC: "V P C",
  VPCs: "V P Sees",
  ALB: "A L B",
  ALBs: "A L Bees",
  NLB: "N L B",
  NLBs: "N L Bees",
  IP: "I P",
  IPs: "I Pees",
  L4: "Layer 4",
  L7: "Layer 7",
  SSE: "S S E",
  QUIC: "quick",

  // Hardware, OS & Metrics
  CPU: "C P U",
  CPUs: "C P Use",
  GPU: "G P U",
  GPUs: "G P Use",
  TPU: "T P U",
  TPUs: "T P Use",
  SSD: "S S D",
  SSDs: "S S Dees",
  HDD: "H D D",
  HDDs: "H D Dees",
  VM: "V M",
  VMs: "V Ems",
  OS: "O S",
  IO: "I O",
  "I/O": "I O",
  TTL: "Tee Tee Ell",
  TTLs: "Tee Tee Ells",
  QPS: "Q P S",
  RPS: "R P S",
  SLA: "S L A",
  SLAs: "S L Ays",
  SLO: "S L O",
  SLOs: "S L Ohs",
  p99: "P ninety nine",
  p95: "P ninety five",
  p90: "P ninety",
  p50: "P fifty",

  // Databases & Distributed Systems
  SQL: "sequel",
  WAL: "write ahead log",
  MVCC: "M V C C",
  LSM: "L S M",
  ORM: "O R M",
  ORMs: "O R Ems",
  CQRS: "C Q R S",
  "2PC": "two phase commit",
  "3PC": "three phase commit",
  CRDT: "C R D T",
  CRDTs: "C R D Tees",

  // Security & Auth
  JWT: "J W T",
  JWTs: "J W Tees",
  OIDC: "O I D C",
  SSO: "S S O",
  RBAC: "R back",
  ABAC: "A back",
  UUID: "U U I D",
  UUIDs: "U U I Dees",
  GUID: "goo id",
  GUIDs: "goo ids",
  CORS: "cores",
  CSRF: "C surf",
  XSS: "X S S",
  IAM: "I A M",
  KMS: "K M S",

  // Cloud Providers & Services
  AWS: "A W S",
  GCP: "G C P",
  EC2: "E C 2",
  S3: "S 3",
  RDS: "R D S",
  SQS: "S Q S",
  SNS: "S N S",
  EKS: "E K S",
  ECS: "E C S",
  GKE: "G K E",
  AKS: "A K S",
  K8s: "Kubernetes",
  "CI/CD": "C I C D",

  // AI & Data
  LLM: "L L M",
  LLMs: "L L Ems",
  RAG: "rag",
  MCP: "M C P",
  NLP: "N L P",

  // Big-O Complexity
  "O(1)": "Big O of 1",
  "O(n)": "Big O of N",
  "O(N)": "Big O of N",
  "O(log n)": "Big O of log N",
  "O(log N)": "Big O of log N",
  "O(n log n)": "Big O of N log N",
  "O(N log N)": "Big O of N log N",
  "O(n^2)": "Big O of N squared",
  "O(N^2)": "Big O of N squared",
};

/**
 * Case-insensitive distinctive tech names, tools, protocols, status codes,
 * and common config directives.
 */
export const CASE_INSENSITIVE_PRONUNCIATIONS = {
  NGINX: "Engine Ex",
  HAProxy: "H A Proxy",
  Traefik: "traffic",
  gRPC: "Jee Are Pee See",
  WebRTC: "Web Are Tee See",
  "HTTP/2": "H T T P 2",
  "HTTP/3": "H T T P 3",
  IPv4: "I P v 4",
  IPv6: "I P v 6",
  "Pub/Sub": "pub sub",

  // Databases & Queues
  Redis: "Reddiss",
  NoSQL: "No Sequel",
  PostgreSQL: "Post Gress Cue Ell",
  MySQL: "My Sequel",
  SQLite: "Sequel Lite",
  GraphQL: "Graph Cue Ell",
  etcd: "et see dee",
  RabbitMQ: "Rabbit M Q",
  DynamoDB: "Dynamo D B",
  MongoDB: "Mongo D B",
  RocksDB: "Rocks D B",
  InfluxDB: "Influx D B",
  CockroachDB: "Cockroach D B",
  MariaDB: "Maria D B",
  DuckDB: "Duck D B",
  ClickHouse: "Click House",

  // DevOps, Languages & Frameworks
  kubectl: "kube control",
  OAuth: "Oh Auth",
  WASM: "wah zum",
  YAML: "yammel",
  JSON: "Jason",
  RegEx: "redge ex",
  DDoS: "D doss",
  DevOps: "Dev Ops",
  MLOps: "M L Ops",
  GitOps: "Git Ops",
  FastAPI: "Fast A P I",
  NumPy: "Num Pie",
  PyTorch: "Pie Torch",
  SciPy: "Sigh Pie",
  Supabase: "Soopa base",
  Vercel: "Ver sell",
  "Next.js": "Next J S",
  "Node.js": "Node J S",
  "Vue.js": "View J S",
  "React.js": "React J S",
  "Express.js": "Express J S",

  // Unit & throughput abbreviations
  ms: "milliseconds",
  "µs": "microseconds",
  "req/s": "requests per second",
  "MB/s": "megabytes per second",
  "GB/s": "gigabytes per second",

  // HTTP Status Codes
  "502": "five oh two",
  "503": "five oh three",
  "504": "five oh four",
  "429": "four twenty nine",
  "404": "four oh four",
  "403": "four oh three",
  "401": "four oh one",
  "301": "three oh one",
  "302": "three oh two",

  // Multipliers
  "10x": "ten times",
  "10×": "ten times",
  "100x": "one hundred times",
  "100×": "one hundred times",
  "1000x": "one thousand times",
  "1,000×": "one thousand times",

  // Specific config directives where expansion is clearer than splitting
  least_conn: "least connections",
  max_fails: "max fails",
  fail_timeout: "fail timeout",
};

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Prepare text for TTS by replacing technical terms with natural phonetic
 * pronunciations while recording exact replacement metadata for caption restoration.
 */
export function prepareSpeechText(narration, customPronunciations = {}) {
  const text = String(narration || "");
  if (!text.trim()) return { spokenText: text, replacements: [] };

  // Build ordered matchers:
  // 1. Custom per-topic overrides (case-insensitive, highest priority)
  // 2. Case-sensitive curated acronyms & Big-O
  // 3. Case-insensitive curated tech tools & status codes
  // 4. Automatic fallback for any unknown ALL-CAPS plural acronym (e.g. "RPCs", "SNIs")
  // 5. Automatic fallback for any snake_case identifier (e.g. "read_timeout")
  const customEntries = Object.entries(customPronunciations || {}).filter(([k, v]) => k && v);
  const customLower = new Map(customEntries.map(([k, v]) => [k.toLowerCase(), v]));
  const ciLower = new Map(
    Object.entries(CASE_INSENSITIVE_PRONUNCIATIONS).map(([k, v]) => [k.toLowerCase(), v])
  );

  // Collect all explicit keys sorted longest-first
  const explicitKeys = [
    ...customEntries.map(([k]) => k),
    ...Object.keys(CASE_SENSITIVE_PRONUNCIATIONS),
    ...Object.keys(CASE_INSENSITIVE_PRONUNCIATIONS),
  ];
  const uniqueExplicit = [...new Set(explicitKeys)].sort((a, b) => b.length - a.length);

  // Single left-to-right pass so earlier replacements are never double-processed!
  const explicitAlternation = uniqueExplicit.map(escapeRegex).join("|");
  const combinedSource =
    `(?<![A-Za-z0-9_])(?:` +
    `(${explicitAlternation})` +
    `|([A-Z]{2,5}s)` +
    `|([a-zA-Z][a-zA-Z0-9]*(?:_[a-zA-Z0-9]+)+)` +
    `)(?![A-Za-z0-9_])`;

  const regex = new RegExp(combinedSource, "g");
  const ciRegex = new RegExp(`(?<![A-Za-z0-9_])(${[...customLower.keys(), ...ciLower.keys()].sort((a, b) => b.length - a.length).map(escapeRegex).join("|")})(?![A-Za-z0-9_])`, "i");

  const replacements = [];

  // Tokenize by scanning with a case-insensitive matcher for CI keys + case-sensitive for CS/fallback
  // To preserve strict left-to-right single-pass order, scan all candidates and pick earliest match.
  const allMatchRegex = new RegExp(
    `(?<![A-Za-z0-9_])(?:` +
      `${uniqueExplicit.map(escapeRegex).join("|")}` +
      `|\\d+(?:\\.\\d+)?(?:ms|µs)` +
      `|[A-Z]{2,5}s` +
      `|[a-zA-Z][a-zA-Z0-9]*(?:_[a-zA-Z0-9]+)+` +
      `)(?![A-Za-z0-9_])`,
    "gi"
  );

  const spokenText = text.replace(allMatchRegex, (matched) => {
    const lower = matched.toLowerCase();

    // 1. Per-topic override (skip malformed hyphenated overrides if we already have a curated rule)
    if (customLower.has(lower)) {
      const customVal = customLower.get(lower);
      const hasCurated =
        Object.prototype.hasOwnProperty.call(CASE_SENSITIVE_PRONUNCIATIONS, matched) ||
        ciLower.has(lower);
      const isMalformedHyphenOverride = hasCurated && /-/.test(customVal);
      if (!isMalformedHyphenOverride) {
        replacements.push({ display: matched, spokenTokens: customVal.trim().split(/\s+/).filter(Boolean) });
        return customVal;
      }
    }

    // 2. Exact case-sensitive match (acronyms, Big-O, short codes)
    if (Object.prototype.hasOwnProperty.call(CASE_SENSITIVE_PRONUNCIATIONS, matched)) {
      const spoken = CASE_SENSITIVE_PRONUNCIATIONS[matched];
      replacements.push({ display: matched, spokenTokens: spoken.trim().split(/\s+/).filter(Boolean) });
      return spoken;
    }

    // 3. Case-insensitive distinctive tech names & directives
    if (ciLower.has(lower)) {
      const spoken = ciLower.get(lower);
      replacements.push({ display: matched, spokenTokens: spoken.trim().split(/\s+/).filter(Boolean) });
      return spoken;
    }

    // 3b. Attached time units (e.g. "480ms" -> "480 milliseconds", "0.4ms" -> "0.4 milliseconds")
    const unitMatch = matched.match(/^(\d+(?:\.\d+)?)(ms|µs)$/i);
    if (unitMatch) {
      const unitWord = unitMatch[2].toLowerCase() === "ms" ? "milliseconds" : "microseconds";
      const spoken = `${unitMatch[1]} ${unitWord}`;
      replacements.push({ display: matched, spokenTokens: spoken.split(/\s+/) });
      return spoken;
    }

    // 4. Unknown ALL-CAPS plural acronym (must match exact uppercase pattern like "RPCs", "SNIs")
    if (/^[A-Z]{2,5}s$/.test(matched)) {
      const spoken = spellPluralAcronym(matched);
      replacements.push({ display: matched, spokenTokens: spoken.trim().split(/\s+/).filter(Boolean) });
      return spoken;
    }

    // 5. Unknown snake_case identifier (e.g. "keepalive_timeout" -> "keepalive timeout")
    if (/^[a-zA-Z][a-zA-Z0-9]*(?:_[a-zA-Z0-9]+)+$/.test(matched)) {
      const spoken = matched.replace(/_/g, " ");
      replacements.push({ display: matched, spokenTokens: spoken.trim().split(/\s+/).filter(Boolean) });
      return spoken;
    }

    // Matched case-insensitively on a case-sensitive key (e.g. lowercase "is" or "os") -> leave untouched!
    return matched;
  });

  // Suppress unused variable warnings
  void regex;
  void ciRegex;

  return { spokenText, replacements };
}

/**
 * Scan narration text for any ALL-CAPS acronyms (3–6 chars) not covered by our
 * pronunciation lexicon or custom overrides, so they can be surfaced in the
 * daily proposal email before rendering.
 */
export function findUnmappedAcronyms(narration, customPronunciations = {}) {
  const known = new Set([
    ...Object.keys(CASE_SENSITIVE_PRONUNCIATIONS),
    ...Object.keys(CASE_INSENSITIVE_PRONUNCIATIONS).map((k) => k.toUpperCase()),
    ...Object.keys(customPronunciations || {}).map((k) => k.toUpperCase()),
    "THE",
    "AND",
    "FOR",
    "NOT",
    "BUT",
    "YOU",
    "ARE",
    "WHY",
    "HOW",
    "RAM",
    "ROM",
    "CAP",
    "ACID",
    "BASE",
    "CRUD",
    "REST",
    "HTTP",
    "HTTPS",
  ]);
  const matches = String(narration || "").match(/\b[A-Z]{3,6}s?\b/g) || [];
  const unknown = new Set();
  for (const m of matches) {
    if (known.has(m) || known.has(m.toUpperCase())) continue;
    if (/^[A-Z]{2,5}s$/.test(m)) continue; // handled automatically by spellPluralAcronym
    unknown.add(m);
  }
  return [...unknown];
}

/**
 * Restore original technical display spellings (e.g. "NGINX", "APIs", "least_conn", "p99")
 * by merging multi-word spoken tokens back into the single original display word
 * while preserving the exact combined [startSec, endSec] audio timing.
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
