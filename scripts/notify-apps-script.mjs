import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findUnmappedAcronyms } from "./pronunciation.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const WEBHOOK_URL = process.env.APPS_SCRIPT_WEBHOOK_URL;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || "";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function postToAppsScript(payload) {
  if (!WEBHOOK_URL) {
    throw new Error("Missing APPS_SCRIPT_WEBHOOK_URL environment variable.");
  }

  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret: WEBHOOK_SECRET, ...payload }),
        redirect: "follow",
        signal: AbortSignal.timeout(90000),
      });

      const body = (await res.text()).trim();
      if (!res.ok) {
        throw new Error(`Apps Script HTTP ${res.status}: ${body.slice(0, 300)}`);
      }
      // Google Apps Script returns HTTP 200 even for auth/login pages or doPost errors!
      if (/^<!doctype html|^<html/i.test(body)) {
        throw new Error(
          `Apps Script returned an HTML page (check that Web App deployment has "Who has access: Anyone" and uses the /exec URL)`
        );
      }
      if (/^unauthorized/i.test(body)) {
        throw new Error(
          `Apps Script rejected WEBHOOK_SECRET ("Unauthorized") — ensure GitHub Secret WEBHOOK_SECRET matches CONFIG.WEBHOOK_SECRET`
        );
      }
      if (/^error:/i.test(body)) {
        throw new Error(`Apps Script error: ${body.slice(0, 300)}`);
      }

      console.log(`📨 Apps Script notified (${payload.event}): ${body.slice(0, 160)}`);
      return;
    } catch (err) {
      lastErr = err;
      const isFatal = /Unauthorized|HTML page/i.test(err.message);
      if (isFatal || attempt === 3) throw err;
      const waitMs = attempt * 2500;
      console.warn(`⚠️  Webhook attempt ${attempt}/3 failed (${err.message}) — retrying in ${waitMs / 1000}s...`);
      await sleep(waitMs);
    }
  }
  throw lastErr;
}

async function main() {
  const event = (process.argv[2] || "proposal").toLowerCase();
  const threadId = process.env.GMAIL_THREAD_ID || "";

  if (event === "proposal") {
    const draftPath = path.resolve(ROOT, process.argv[3] || "topics/pending.json");
    if (!fs.existsSync(draftPath)) {
      throw new Error(`Draft file not found: ${draftPath}`);
    }
    const script = JSON.parse(fs.readFileSync(draftPath, "utf8"));
    const interview = script.scenes.find((s) => s.type === "interview-hook");

    const allNarration = script.scenes.map((s) => s.narration || "").join(" ");
    const unmappedTerms = findUnmappedAcronyms(allNarration, script.pronunciations);

    const sceneSummary = [
      ...script.scenes.map((s, i) => `${i + 1}. [${s.type}] ${s.narration}`),
      unmappedTerms.length > 0
        ? `\n⚠️ New acronyms to check pronunciation: ${unmappedTerms.join(", ")}`
        : "",
    ]
      .filter(Boolean)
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
    if (!fs.existsSync(resultJsonPath)) {
      throw new Error(`Result metadata file not found: ${resultJsonPath}`);
    }
    const meta = JSON.parse(fs.readFileSync(resultJsonPath, "utf8"));
    const mp4Buf = fs.readFileSync(meta.mp4Path);
    const mp4SizeMb = (mp4Buf.length / (1024 * 1024)).toFixed(2);
    console.log(
      `📤 Uploading ${path.basename(meta.mp4Path)} (${mp4SizeMb} MB) to Apps Script -> Google Drive...`
    );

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
