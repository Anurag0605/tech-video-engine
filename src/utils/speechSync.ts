import type { WordTiming } from "../types";

/**
 * Speech-sync engine: maps what the narrator is saying to which visual
 * element should be highlighted.
 *
 * Guarantees:
 *  - Strict word matching (no "at" matching "dispatch", no "a" matching "fail").
 *  - Stopwords are ignored on both sides so filler words never trigger cues.
 *  - Sequential cues are strictly ordered: step N is only searched for AFTER step N-1.
 *  - Every step gets a minimum on-screen dwell time — no step is ever skipped.
 */

export const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "but", "nor", "to", "of", "in", "on", "at", "for",
  "with", "by", "from", "as", "is", "it", "its", "be", "are", "was", "were", "been",
  "so", "that", "this", "these", "those", "your", "you", "our", "their", "they", "we",
  "he", "she", "his", "her", "them", "us", "my", "me", "one", "once", "out", "any",
  "all", "into", "onto", "than", "then", "when", "what", "which", "while", "has",
  "have", "had", "not", "no", "can", "will", "just", "very", "more", "most", "less",
  "per", "do", "does", "did", "if", "up", "down", "over", "here", "there", "how",
  "why", "who", "every", "each", "some", "even", "also", "only", "too", "now",
]);

export const cleanToken = (s: string) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Split a phrase into meaningful lowercase content tokens (no stopwords). */
export function toContentTokens(phrase: string): string[] {
  return String(phrase || "")
    .split(/[\s\-/]+/)
    .map(cleanToken)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

/**
 * Strict spoken-vs-target token comparison.
 *  - exact match
 *  - spoken word extends target ("dispatches" ~ "dispatch", "probes" ~ "probe")
 *  - spoken word is a near-complete stem of target ("isolate" ~ "isolated")
 *  - long target embedded in spoken word ("unhealthy" ~ "health")
 */
export function tokenMatches(spoken: string, target: string): boolean {
  if (!spoken || !target) return false;
  if (spoken === target) return true;
  if (target.length >= 3 && spoken.startsWith(target)) return true;
  if (spoken.length >= 4 && target.startsWith(spoken) && target.length - spoken.length <= 3) {
    return true;
  }
  if (target.length >= 5 && spoken.includes(target)) return true;
  return false;
}

/**
 * Extract words belonging to a scene and shift their timestamps to be
 * scene-local (starting at 0.0s).
 */
export function getSceneLocalWords(
  allWords: WordTiming[],
  sceneStartSec: number,
  sceneEndSec: number
): WordTiming[] {
  return allWords
    .filter((w) => w.startSec >= sceneStartSec - 0.05 && w.startSec < sceneEndSec - 0.02)
    .map((w) => ({
      text: w.text,
      startSec: Math.max(0, Number((w.startSec - sceneStartSec).toFixed(3))),
      endSec: Math.max(0.05, Number((w.endSec - sceneStartSec).toFixed(3))),
    }));
}

/**
 * Find the first scene-local timestamp (seconds) AFTER `afterSec` when the narrator
 * speaks any candidate keyword/phrase. Candidates are tried in priority order.
 * Returns null if none is found.
 */
export function findSpeechCueSec(
  sceneWords: WordTiming[],
  candidates: string[],
  afterSec: number = -Infinity
): number | null {
  if (!sceneWords.length || !candidates.length) return null;

  const content = sceneWords
    .map((w) => ({ t: cleanToken(w.text), s: w.startSec }))
    .filter((w) => w.t.length > 0 && !STOPWORDS.has(w.t) && w.s > afterSec + 0.001);

  for (const raw of candidates) {
    const tokens = toContentTokens(raw);
    if (!tokens.length) continue;

    for (let i = 0; i + tokens.length <= content.length; i++) {
      let ok = true;
      for (let j = 0; j < tokens.length; j++) {
        if (!tokenMatches(content[i + j].t, tokens[j])) {
          ok = false;
          break;
        }
      }
      if (ok) return content[i].s;
    }
  }
  return null;
}

/**
 * Build prioritized cue candidates for a sequential item (timeline step, card, etc.):
 * explicit cue > full title > title words > tag/badge > detail content words.
 */
export function buildItemCueCandidates(item: {
  cue?: string;
  title?: string;
  tag?: string;
  detail?: string;
}): string[] {
  const list: string[] = [];
  if (item.cue) list.push(item.cue);
  if (item.title) {
    list.push(item.title);
    list.push(...toContentTokens(item.title));
  }
  if (item.tag) list.push(item.tag);
  if (item.detail) list.push(...toContentTokens(item.detail).filter((t) => t.length >= 4));
  return list.filter(Boolean);
}

export interface SequentialCueResult {
  /** Scene-local start second for each item, strictly increasing. */
  starts: number[];
  /** Whether each item was matched to actual speech (vs estimated). */
  matched: boolean[];
}

/**
 * Resolve strictly ordered, never-skipped highlight start times for N sequential items.
 */
export function resolveSequentialCues(
  sceneWords: WordTiming[],
  candidateLists: string[][],
  totalSec: number,
  opts: { firstAtZero?: boolean; minDwellSec?: number } = {}
): SequentialCueResult {
  const n = candidateLists.length;
  if (n === 0) return { starts: [], matched: [] };

  const firstAtZero = opts.firstAtZero ?? true;
  const minDwell = Math.max(0, opts.minDwellSec ?? 0.9);
  const safeTotal = Math.max(0.5, totalSec);

  // 1. Ordered search: each item is only searched for after the previous item's spoken cue
  const raw: (number | null)[] = [];
  const matched: boolean[] = [];
  let searchAfter = -Infinity;

  for (let k = 0; k < n; k++) {
    const cue = findSpeechCueSec(sceneWords, candidateLists[k], searchAfter);
    if (cue !== null) searchAfter = cue;

    if (k === 0 && firstAtZero) {
      raw.push(0);
      matched.push(true);
    } else {
      raw.push(cue);
      matched.push(cue !== null);
    }
  }
  if (raw[0] === null) raw[0] = 0;

  // 2. Fill unmatched items by interpolating between known neighbours
  const spokenEnd =
    sceneWords.length > 0 ? sceneWords[sceneWords.length - 1].endSec : safeTotal * 0.85;
  const tailAnchor = Math.min(safeTotal, Math.max(spokenEnd, (raw[0] as number) + 0.5));

  for (let k = 1; k < n; k++) {
    if (raw[k] !== null) continue;
    let p = k - 1;
    while (p > 0 && raw[p] === null) p--;
    let q = k + 1;
    while (q < n && raw[q] === null) q++;
    const pv = raw[p] as number;
    const qv = q < n ? (raw[q] as number) : tailAnchor;
    raw[k] = pv + ((qv - pv) * (k - p)) / (q - p);
  }

  const starts = raw.map((v) => Number(v));

  // 3. Enforce strict ordering + minimum dwell (forward), then fit inside the scene (backward)
  for (let k = 1; k < n; k++) {
    starts[k] = Math.max(starts[k], starts[k - 1] + minDwell);
  }
  starts[n - 1] = Math.min(starts[n - 1], safeTotal - minDwell);
  for (let k = n - 2; k >= 0; k--) {
    starts[k] = Math.min(starts[k], starts[k + 1] - minDwell);
  }

  // 4. Scene too short for the dwell budget -> even distribution
  if (starts[0] < 0 || (firstAtZero && starts[0] !== 0 && starts[0] < 0)) {
    for (let k = 0; k < n; k++) starts[k] = (k / n) * safeTotal;
  }
  if (firstAtZero) starts[0] = 0;

  return {
    starts: starts.map((s) => Number(Math.max(0, s).toFixed(3))),
    matched,
  };
}

/**
 * Split a scene's spoken duration into N natural beat timestamps based on
 * sentence/clause pauses when explicit keyword cues aren't available.
 */
export function getNaturalBeatStarts(
  sceneWords: WordTiming[],
  count: number,
  fallbackDurationSec: number
): number[] {
  if (count <= 1) return [0];

  const totalSec =
    sceneWords.length > 0
      ? Math.max(1.5, sceneWords[sceneWords.length - 1].endSec)
      : Math.max(1.5, fallbackDurationSec);

  const clauseStarts: number[] = [0];
  for (let i = 0; i < sceneWords.length - 1; i++) {
    const w = sceneWords[i];
    const next = sceneWords[i + 1];
    if (/[.!?,;:—]$/.test(w.text) || next.startSec - w.endSec > 0.2) {
      clauseStarts.push(next.startSec);
    }
  }

  if (clauseStarts.length >= count) {
    const picked: number[] = [];
    for (let k = 0; k < count; k++) {
      const idx = Math.floor((k * clauseStarts.length) / count);
      picked.push(clauseStarts[idx]);
    }
    return picked;
  }

  return Array.from({ length: count }, (_, idx) => (idx / count) * totalSec);
}
