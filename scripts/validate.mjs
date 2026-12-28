import fs from "node:fs";
import path from "node:path";
import {
  buildItemCueCandidates,
  findSpeechCueSec,
  resolveSequentialCues,
} from "../src/utils/speechSync.ts";

/** Pseudo word timings from narration text (display words, same as rendered captions). */
function pseudoWords(narration) {
  return String(narration || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((text, i) => ({ text, startSec: i * 0.4, endSec: i * 0.4 + 0.35 }));
}

/**
 * Check that each sequential item (timeline step / deep-dive card) can be located
 * in the narration IN ORDER, so the highlight never skips or jumps backwards.
 */
function checkSequentialCues(prefix, narration, items, kindLabel, errors, warnings) {
  const words = pseudoWords(narration);
  const totalSec = words.length * 0.4 + 1;
  const lists = items.map((it) =>
    buildItemCueCandidates({ cue: it.cue, title: it.title, tag: it.tag ?? it.badge, detail: it.detail })
  );
  const res = resolveSequentialCues(words, lists, totalSec, { firstAtZero: true, minDwellSec: 0 });

  let searchAfter = -Infinity;
  items.forEach((it, idx) => {
    if (it.cue) {
      const cueSec = findSpeechCueSec(words, [it.cue], searchAfter);
      if (cueSec === null) {
        errors.push(
          `${prefix}: ${kindLabel} ${idx + 1} cue "${it.cue}" is not spoken in the narration (in order after the previous ${kindLabel})`
        );
        return;
      }
      searchAfter = cueSec;
    } else if (idx > 0 && !res.matched[idx]) {
      warnings.push(
        `${prefix}: ${kindLabel} ${idx + 1} ("${it.title}") is never clearly mentioned in the narration — highlight timing will be estimated. Add a "cue" word.`
      );
    }
  });
}

export const VALID_THEMES = new Set(["light", "dark"]);
export const VALID_PRESETS = new Set([
  "auto",
  "editorial-paper",
  "obsidian-blueprint",
  "slate-studio",
  "warm-sand",
  "midnight-mono",
]);
export const VALID_COMPLEXITIES = new Set(["simple", "medium", "complex"]);
export const VALID_ICONS = new Set([
  "users",
  "server",
  "database",
  "zap",
  "layers",
  "cpu",
  "shield",
  "globe",
  "box",
  "brain",
  "clock",
  "alert",
]);
export const VALID_NODE_STATUSES = new Set([
  "neutral",
  "healthy",
  "overloaded",
  "fast",
  "accent",
]);
export const VALID_TONES = new Set(["danger", "fast", "accent"]);
export const VALID_SCENE_TYPES = new Set([
  "hook",
  "architecture",
  "compare",
  "code",
  "timeline",
  "metric-spotlight",
  "deep-dive-cards",
  "queue-flow",
  "annotated-chart",
  "interview-hook",
  "outro",
]);

export const MIN_TARGET_DURATION_SEC = 45;
export const MAX_TARGET_DURATION_SEC = 70;

export const BANNED_CLICHES = [
  "in today's video",
  "let's dive in",
  "game-changer",
  "game changer",
  "revolutionize",
  "seamless",
  "in conclusion",
  "welcome back",
  "today we will learn",
];

export function countWords(text) {
  return String(text || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

/**
 * Validate a VideoScript JSON object for schema correctness, visual layout safety,
 * and duration bounds. Returns { ok, errors, warnings, stats }.
 */
export function validateScript(script) {
  const errors = [];
  const warnings = [];

  if (!script || typeof script !== "object") {
    return { ok: false, errors: ["Script must be a JSON object"], warnings, stats: {} };
  }

  if (!script.id || typeof script.id !== "string") errors.push("Missing string field: id");
  if (!script.title || typeof script.title !== "string") errors.push("Missing string field: title");
  if (script.theme && !VALID_THEMES.has(script.theme)) {
    errors.push(`Invalid theme "${script.theme}" (expected light | dark)`);
  }
  if (script.visualPreset && !VALID_PRESETS.has(script.visualPreset)) {
    errors.push(`Invalid visualPreset "${script.visualPreset}"`);
  }
  if (script.complexity && !VALID_COMPLEXITIES.has(script.complexity)) {
    errors.push(`Invalid complexity "${script.complexity}" (expected simple | medium | complex)`);
  }

  if (!Array.isArray(script.scenes) || script.scenes.length < 3) {
    errors.push("Script must contain at least 3 scenes");
  }

  let totalWords = 0;

  if (Array.isArray(script.scenes)) {
    script.scenes.forEach((scene, idx) => {
      const prefix = `Scene ${idx + 1} (${scene?.type || "unknown"})`;
      if (!scene || typeof scene !== "object") {
        errors.push(`${prefix}: scene must be an object`);
        return;
      }
      if (!VALID_SCENE_TYPES.has(scene.type)) {
        errors.push(`${prefix}: unsupported scene type "${scene.type}"`);
        return;
      }
      if (!scene.narration || typeof scene.narration !== "string" || !scene.narration.trim()) {
        errors.push(`${prefix}: missing non-empty narration`);
      } else {
        totalWords += countWords(scene.narration);
        const lowerNarr = scene.narration.toLowerCase();
        for (const cliche of BANNED_CLICHES) {
          if (lowerNarr.includes(cliche)) {
            warnings.push(`${prefix}: narration uses banned AI cliché "${cliche}"`);
          }
        }
      }

      switch (scene.type) {
        case "hook": {
          if (!scene.headline) errors.push(`${prefix}: missing headline`);
          else if (countWords(scene.headline) > 14) {
            warnings.push(`${prefix}: headline exceeds 14 words and may wrap too tall`);
          }
          if (scene.badge && !VALID_TONES.has(scene.badge.tone)) {
            errors.push(`${prefix}: invalid badge tone "${scene.badge.tone}"`);
          }
          break;
        }
        case "architecture": {
          if (!Array.isArray(scene.nodes) || scene.nodes.length < 2) {
            errors.push(`${prefix}: architecture scene needs at least 2 nodes`);
          } else {
            const ids = new Set();
            for (const n of scene.nodes) {
              if (!n.id) errors.push(`${prefix}: node missing id`);
              ids.add(n.id);
              if (!VALID_ICONS.has(n.icon)) errors.push(`${prefix}: invalid node icon "${n.icon}"`);
              if (!VALID_NODE_STATUSES.has(n.status)) {
                errors.push(`${prefix}: invalid node status "${n.status}"`);
              }
              if (n.x < 15 || n.x > 85) {
                errors.push(`${prefix}: node "${n.id}" x=${n.x} out of safe bounds [15..85]`);
              }
              if (n.y < 14 || n.y > 74) {
                errors.push(`${prefix}: node "${n.id}" y=${n.y} out of safe bounds [14..74]`);
              }
            }
            // Pairwise overlap guard
            for (let i = 0; i < scene.nodes.length; i++) {
              for (let j = i + 1; j < scene.nodes.length; j++) {
                const a = scene.nodes[i];
                const b = scene.nodes[j];
                const dx = Math.abs(a.x - b.x);
                const dy = Math.abs(a.y - b.y);
                if (dx < 20 && dy < 16) {
                  warnings.push(
                    `${prefix}: nodes "${a.id}" and "${b.id}" are very close (dx=${dx}, dy=${dy}) and may overlap`
                  );
                }
              }
            }
            if (Array.isArray(scene.edges)) {
              for (const e of scene.edges) {
                if (!ids.has(e.from) || !ids.has(e.to)) {
                  errors.push(`${prefix}: edge references unknown node (${e.from} -> ${e.to})`);
                }
              }
            }
          }
          break;
        }
        case "compare": {
          if (!scene.top || !scene.bottom) {
            errors.push(`${prefix}: compare scene requires both top and bottom cards`);
          } else {
            for (const key of ["top", "bottom"]) {
              const card = scene[key];
              if (card.cue && scene.narration && findSpeechCueSec(pseudoWords(scene.narration), [card.cue]) === null) {
                errors.push(`${prefix}: ${key}.cue "${card.cue}" is not spoken in the narration`);
              }
              if (!VALID_TONES.has(card.tone)) {
                errors.push(`${prefix}: ${key}.tone "${card.tone}" is invalid`);
              }
              if (!Array.isArray(card.points) || card.points.length === 0) {
                errors.push(`${prefix}: ${key}.points must be a non-empty array`);
              } else if (card.points.length > 3) {
                warnings.push(`${prefix}: ${key}.points has >3 bullets and may crowd captions`);
              }
            }
          }
          break;
        }
        case "code": {
          if (!Array.isArray(scene.lines) || scene.lines.length === 0) {
            errors.push(`${prefix}: code scene requires non-empty lines[]`);
          } else {
            if (scene.lines.length > 8) {
              warnings.push(`${prefix}: ${scene.lines.length} code lines may crowd captions (keep <= 8)`);
            }
            for (const line of scene.lines) {
              if (line.length > 62) {
                warnings.push(`${prefix}: code line exceeds 62 chars and may wrap awkwardly`);
                break;
              }
            }
          }
          break;
        }
        case "timeline": {
          if (!Array.isArray(scene.steps) || scene.steps.length < 2 || scene.steps.length > 4) {
            errors.push(`${prefix}: timeline scene requires 2 to 4 steps`);
          } else if (scene.narration) {
            checkSequentialCues(prefix, scene.narration, scene.steps, "step", errors, warnings);
          }
          break;
        }
        case "metric-spotlight": {
          if (!scene.heroValue || !scene.heroLabel) {
            errors.push(`${prefix}: metric-spotlight requires heroValue and heroLabel`);
          }
          if (scene.comparisons && scene.comparisons.length > 3) {
            warnings.push(`${prefix}: >3 comparison bars may crowd captions`);
          }
          break;
        }
        case "deep-dive-cards": {
          if (!Array.isArray(scene.items) || scene.items.length < 2 || scene.items.length > 3) {
            errors.push(`${prefix}: deep-dive-cards requires 2 to 3 items`);
          } else {
            for (const item of scene.items) {
              if (!VALID_ICONS.has(item.icon)) errors.push(`${prefix}: invalid icon "${item.icon}"`);
              if (!VALID_TONES.has(item.tone)) errors.push(`${prefix}: invalid tone "${item.tone}"`);
            }
            if (scene.narration) {
              checkSequentialCues(prefix, scene.narration, scene.items, "card", errors, warnings);
            }
          }
          break;
        }
        case "queue-flow": {
          if (!scene.title || !scene.incomingLabel || !scene.bucketLabel || !scene.outflowLabel) {
            errors.push(`${prefix}: queue-flow requires title, incomingLabel, bucketLabel, outflowLabel`);
          }
          break;
        }
        case "annotated-chart": {
          if (!scene.title || !Array.isArray(scene.series) || scene.series.length === 0) {
            errors.push(`${prefix}: annotated-chart requires title and non-empty series[]`);
          } else {
            for (const s of scene.series) {
              if (!Array.isArray(s.points) || s.points.length < 4) {
                errors.push(`${prefix}: series "${s.label}" requires at least 4 data points`);
              }
            }
          }
          break;
        }
        case "interview-hook": {
          if (!scene.takeaway || !scene.question || !scene.cta) {
            errors.push(`${prefix}: interview-hook requires takeaway, question, and cta`);
          }
          if (!Array.isArray(scene.options) || scene.options.length < 2 || scene.options.length > 3) {
            errors.push(`${prefix}: interview-hook requires 2 to 3 options`);
          }
          break;
        }
        case "outro": {
          if (!scene.punchline) errors.push(`${prefix}: outro requires punchline`);
          break;
        }
      }
    });
  }

  // Approximate speaking duration at ~2.65 words/sec
  const estDurationSec = Number((totalWords / 2.65).toFixed(1));
  if (estDurationSec < 38) {
    warnings.push(
      `Estimated narration duration (${estDurationSec}s, ${totalWords} words) is below the 45s target`
    );
  }
  if (estDurationSec > MAX_TARGET_DURATION_SEC) {
    warnings.push(
      `Estimated narration duration (${estDurationSec}s, ${totalWords} words) exceeds the ${MAX_TARGET_DURATION_SEC}s cap`
    );
  }

  if (!script.social || typeof script.social !== "object") {
    errors.push("Missing social metadata object");
  } else if (
    Array.isArray(script.scenes) &&
    script.scenes.some((s) => s.type === "interview-hook") &&
    !script.social.pinnedComment
  ) {
    warnings.push("Script uses interview-hook scene but social.pinnedComment is missing");
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: {
      sceneCount: Array.isArray(script.scenes) ? script.scenes.length : 0,
      totalWords,
      estDurationSec,
    },
  };
}

/**
 * Validate synthesized word timings and caption phrases for zero overlaps,
 * monotonicity, and full coverage.
 */
export function validateCaptionIntegrity(words, phrases) {
  const errors = [];
  if (!Array.isArray(words) || words.length === 0) {
    errors.push("No caption words generated");
    return { ok: false, errors };
  }
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!w.text || !w.text.trim()) errors.push(`Word ${i} has empty text`);
    if (w.endSec <= w.startSec) {
      errors.push(`Word ${i} ("${w.text}") has non-positive duration (${w.startSec} -> ${w.endSec})`);
    }
    if (i > 0 && w.startSec < words[i - 1].endSec - 0.001) {
      errors.push(
        `Word ${i} ("${w.text}") overlaps previous word (${w.startSec} < ${words[i - 1].endSec})`
      );
    }
  }
  for (let i = 0; i < phrases.length; i++) {
    const p = phrases[i];
    if (p.words.length === 0) errors.push(`Phrase ${i} is empty`);
    if (p.words.length > 6) errors.push(`Phrase ${i} has too many words (${p.words.length})`);
    if (i > 0 && p.startSec < phrases[i - 1].endSec - 0.001) {
      errors.push(
        `Phrase ${i} overlaps previous phrase (${p.startSec} < ${phrases[i - 1].endSec})`
      );
    }
  }
  return { ok: errors.length === 0, errors };
}

// Allow running directly: node scripts/validate.mjs topics/load-balancer.json
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const target = process.argv[2] || "topics/load-balancer.json";
  const abs = path.resolve(process.cwd(), target);
  const raw = JSON.parse(fs.readFileSync(abs, "utf8"));
  const res = validateScript(raw);
  console.log(`\n🔍 Validating ${target}`);
  console.log(`   Scenes: ${res.stats.sceneCount} | Words: ${res.stats.totalWords} | Est: ~${res.stats.estDurationSec}s`);
  for (const w of res.warnings) console.warn(`   ⚠️  ${w}`);
  for (const e of res.errors) console.error(`   ❌ ${e}`);
  if (!res.ok) process.exit(1);
  console.log("   ✅ Script validation passed!\n");
}
