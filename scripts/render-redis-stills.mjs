import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const OUT_DIR =
  process.argv[2] ||
  path.join(ROOT, "out", "redis-world-stills");

const STILLS = [
  { name: "01_hook.png", frame: 75, label: "Beat 1: Hook (2.5s)" },
  { name: "02_fix_redis.png", frame: 390, label: "Beat 3: Fix — Redis Drops In (13.0s)" },
  { name: "03_one_request_hit.png", frame: 790, label: "Beat 4: One Request — Cache HIT + TTL Ring (26.3s)" },
  { name: "04_proof_race.png", frame: 1060, label: "Beat 5: Proof — Latency Race (35.3s)" },
  { name: "05_code_live.png", frame: 1335, label: "Beat 6: Code + Synchronized Mini-Diagram (44.5s)" },
  { name: "06_quiz_countdown.png", frame: 1650, label: "Beat 8: Quiz + 3s Countdown (55.0s)" },
];

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log("📦 Bundling RedisWorld composition...");
  const serveUrl = await bundle({
    entryPoint: path.join(ROOT, "src", "index.ts"),
    webpackOverride: (c) => c,
  });

  const composition = await selectComposition({
    serveUrl,
    id: "RedisWorld",
    inputProps: { words: [], sceneTimings: [], sfxFiles: {} },
  });

  for (const s of STILLS) {
    const outPath = path.join(OUT_DIR, s.name);
    await renderStill({
      composition,
      serveUrl,
      frame: s.frame,
      output: outPath,
      inputProps: { words: [], sceneTimings: [], sfxFiles: {} },
    });
    console.log(`🖼️  Rendered ${s.label} -> ${outPath}`);
  }
  console.log("✅ All 6 stills ready!");
}

main().catch((err) => {
  console.error("❌ Still render failed:", err);
  process.exit(1);
});
