import type { WordTiming } from "../types";

export interface CaptionPhrase {
  words: WordTiming[];
  startSec: number;
  endSec: number;
  text: string;
}

export const MAX_WORDS_PER_PHRASE = 5;
export const MAX_CHARS_PER_PHRASE = 34;

export function normalizeWord(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Sanitize word timings so they are strictly monotonic, non-overlapping,
 * and every word has a positive duration.
 */
export function sanitizeWordTimings(rawWords: WordTiming[]): WordTiming[] {
  const cleaned: WordTiming[] = [];
  for (const raw of rawWords) {
    const text = String(raw?.text ?? "").trim();
    if (!text) continue;

    let startSec = Number.isFinite(raw.startSec) ? Math.max(0, raw.startSec) : 0;
    let endSec = Number.isFinite(raw.endSec) ? raw.endSec : startSec + 0.18;

    const prev = cleaned[cleaned.length - 1];
    if (prev && startSec < prev.endSec) {
      startSec = prev.endSec;
    }
    if (endSec <= startSec) {
      endSec = startSec + 0.08;
    }

    cleaned.push({
      text,
      startSec: Number(startSec.toFixed(3)),
      endSec: Number(endSec.toFixed(3)),
    });
  }
  return cleaned;
}

/**
 * Group word timings into concise, readable, non-overlapping caption phrases
 * suitable for 1080x1920 Shorts/Reels without wrapping past 2 lines.
 */
export function groupCaptionPhrases(
  rawWords: WordTiming[],
  maxWords = MAX_WORDS_PER_PHRASE,
  maxChars = MAX_CHARS_PER_PHRASE
): CaptionPhrase[] {
  const words = sanitizeWordTimings(rawWords);
  const phrases: CaptionPhrase[] = [];
  let current: WordTiming[] = [];
  let currentLen = 0;

  const flush = () => {
    if (current.length === 0) return;
    phrases.push({
      words: current,
      startSec: current[0].startSec,
      endSec: Number((current[current.length - 1].endSec + 0.1).toFixed(3)),
      text: current.map((w) => w.text).join(" "),
    });
    current = [];
    currentLen = 0;
  };

  for (const word of words) {
    const prev = current[current.length - 1];
    const hasGap = prev ? word.startSec - prev.endSec > 0.24 : false;
    const endsSentence = prev ? /[.?!,:;—–]$/.test(prev.text) : false;
    const nextLen = currentLen === 0 ? word.text.length : currentLen + 1 + word.text.length;
    const exceedsChars = current.length > 0 && nextLen > maxChars;

    if (current.length >= maxWords || hasGap || endsSentence || exceedsChars) {
      flush();
    }

    current.push(word);
    currentLen = current.length === 1 ? word.text.length : currentLen + 1 + word.text.length;
  }
  flush();

  // Clamp phrase endSec so consecutive phrases never overlap
  for (let i = 0; i < phrases.length - 1; i++) {
    const nextStart = phrases[i + 1].startSec;
    if (phrases[i].endSec > nextStart - 0.01) {
      phrases[i].endSec = Number(
        Math.max(phrases[i].startSec + 0.05, nextStart - 0.01).toFixed(3)
      );
    }
  }

  return phrases;
}

export function formatSrtTime(sec: number): string {
  const totalMs = Math.max(0, Math.round(sec * 1000));
  const hrs = Math.floor(totalMs / 3600000);
  const mins = Math.floor((totalMs % 3600000) / 60000);
  const secs = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

export function buildSrt(words: WordTiming[]): string {
  const phrases = groupCaptionPhrases(words);
  return phrases
    .map(
      (p, idx) =>
        `${idx + 1}\n${formatSrtTime(p.startSec)} --> ${formatSrtTime(p.endSec)}\n${p.text}\n`
    )
    .join("\n");
}
