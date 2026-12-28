import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const WEBHOOK_URL = process.env.APPS_SCRIPT_WEBHOOK_URL;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || "";

async function postToAppsScript(payload) {
  if (!WEBHOOK_URL) {
    throw new Error("Missing APPS_SCRIPT_WEBHOOK_URL environment variable.");
  }

  const res = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret: WEBHOOK_SECRET, ...payload }),
    redirect: "follow",
  });

  const body = await res.text();
  if (!res.ok) {
    throw new Error(`Apps Script webhook HTTP ${res.status}: ${body.slice(0, 300)}`);
  }
  console.log(`📨 Apps Script notified (${payload.event}): ${body.slice(0, 160)}`);
}

async function main() {
  const event = (process.argv[2] || "proposal").toLowerCase();
  const threadId = process.env.GMAIL_THREAD_ID || "";

  if (event === "proposal") {
    const draftPath = path.resolve(ROOT, process.argv[3] || "topics/pending.json");
    const script = JSON.parse(fs.readFileSync(draftPath, "utf8"));
    const interview = script.scenes.find((s) => s.type === "interview-hook");

    const sceneSummary = script.scenes
      .map((s, i) => `${i + 1}. [${s.type}] ${s.narration}`)
      .join("\n");

    const mcqPreview = interview
      ? [
          interview.question,
          ...(interview.options || []).map((o) => `  ${o.key}) ${o.text}`),
        ].join("\n")
      : "(none)";

    await postToAppsScript({
      event: "proposal",
      threadId,
      id: script.id,
      title: script.title,
      category: script.category || "System Design",
      complexity: script.complexity || "medium",
      visualPreset: script.visualPreset || "auto",
      learningObjective: script.learningObjective || "",
      sceneSummary,
      mcqPreview,
      instagramCaption: script.social?.caption || "",
      pinnedComment: script.social?.pinnedComment || "",
    });
    return;
  }

  if (event === "video") {
    const resultJsonPath = path.resolve(ROOT, process.argv[3]);
    const meta = JSON.parse(fs.readFileSync(resultJsonPath, "utf8"));
    const mp4Buf = fs.readFileSync(meta.mp4Path);
    const mp4SizeMb = (mp4Buf.length / (1024 * 1024)).toFixed(2);
    console.log(`📤 Uploading ${path.basename(meta.mp4Path)} (${mp4SizeMb} MB) to Apps Script -> Google Drive...`);

    await postToAppsScript({
      event: "video",
      threadId,
      id: meta.id,
      title: meta.title,
      category: meta.category,
      durationSec: meta.durationSec,
      visualPreset: meta.visualPreset,
      instagramCaption: meta.instagramCaption,
      pinnedComment: meta.pinnedComment,
      youtubeTitle: meta.youtubeTitle,
      youtubeDescription: meta.youtubeDescription,
      mp4Filename: path.basename(meta.mp4Path),
      mp4Base64: mp4Buf.toString("base64"),
    });
    return;
  }

  throw new Error(`Unknown notify event "${event}" (expected "proposal" | "video")`);
}

main().catch((err) => {
  console.error("❌ Notification failed:", err.message || err);
  process.exit(1);
});
