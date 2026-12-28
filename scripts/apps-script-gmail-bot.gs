/**
 * StackTheory Gmail + Google Drive Automation Bot (Google Apps Script)
 *
 * Paste this entire file into https://script.google.com (100% free, runs 24/7
 * even when your Mac is shut down).
 *
 * SETUP:
 * 1. Fill in the 4 constants inside CONFIG below.
 * 2. Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone.
 *    Copy the Web App URL into your GitHub Repo Secret: APPS_SCRIPT_WEBHOOK_URL.
 * 3. Triggers (clock icon on left) -> Add Trigger:
 *    - Function: checkEmailReplies
 *    - Event source: Time-driven
 *    - Type: Minutes timer -> Every 5 minutes
 */

const CONFIG = {
  // Your Gmail address (where proposals & finished videos are sent)
  YOUR_EMAIL: "YOUR_EMAIL@gmail.com",

  // GitHub username and public repo name (e.g. "anurag" and "tech-video-engine")
  GITHUB_OWNER: "YOUR_GITHUB_USERNAME",
  GITHUB_REPO: "tech-video-engine",

  // GitHub Fine-Grained Personal Access Token (Contents: Read & Write)
  GITHUB_TOKEN: "github_pat_REPLACE_ME",

  // Any random password string — must match GitHub Secret WEBHOOK_SECRET
  WEBHOOK_SECRET: "REPLACE_WITH_ANY_RANDOM_SECRET",

  // Google Drive folder name where rendered MP4s will be saved
  DRIVE_FOLDER_NAME: "StackTheory Videos",
};

const SUBJECT_TAG = "[StackTheory Daily]";

/**
 * Receives webhooks from GitHub Actions:
 *  - event: "proposal" -> emails you today's topic + script + MCQ for approval
 *  - event: "video"    -> saves MP4 to Google Drive & replies with Drive link + captions
 */
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);

    if (CONFIG.WEBHOOK_SECRET && data.secret !== CONFIG.WEBHOOK_SECRET) {
      return ContentService.createTextOutput("Unauthorized").setMimeType(
        ContentService.MimeType.TEXT
      );
    }

    if (data.event === "proposal") {
      handleProposalEmail(data);
      return ContentService.createTextOutput("Proposal emailed");
    }

    if (data.event === "video") {
      handleVideoDelivery(data);
      return ContentService.createTextOutput("Video saved to Drive and emailed");
    }

    return ContentService.createTextOutput("Unknown event");
  } catch (err) {
    return ContentService.createTextOutput("Error: " + err.message);
  }
}

function handleProposalEmail(data) {
  const subject = `${SUBJECT_TAG} ${data.title}`;
  const body = [
    `New @stacktheory video proposal is ready!`,
    ``,
    `TOPIC: ${data.title} (${data.category} | ${data.complexity} | ${data.visualPreset})`,
    `GOAL:  ${data.learningObjective}`,
    ``,
    `--- SCRIPT PREVIEW ---`,
    data.sceneSummary,
    ``,
    `--- INSTAGRAM MCQ ---`,
    data.mcqPreview,
    ``,
    `--- PINNED COMMENT ANSWER ---`,
    data.pinnedComment,
    ``,
    `==========================================`,
    `REPLY TO THIS EMAIL WITH ONE OF:`,
    `  APPROVE          -> renders the 1080x1920 video & sends Drive link`,
    `  REJECT           -> pitches a brand-new topic`,
    `  <any prompt>     -> creates & renders your custom topic or tweak`,
    `==========================================`,
  ].join("\n");

  if (data.threadId) {
    try {
      const thread = GmailApp.getThreadById(data.threadId);
      if (thread) {
        thread.reply(body);
        return;
      }
    } catch (_) {}
  }

  GmailApp.sendEmail(CONFIG.YOUR_EMAIL, subject, body);
}

function handleVideoDelivery(data) {
  const folder = getOrCreateFolder(CONFIG.DRIVE_FOLDER_NAME);
  const decoded = Utilities.base64Decode(data.mp4Base64);
  const blob = Utilities.newBlob(decoded, "video/mp4", data.mp4Filename);
  const file = folder.createFile(blob);
  const driveUrl = file.getUrl();

  const body = [
    `Your @stacktheory video is rendered & verified (${data.durationSec}s)!`,
    ``,
    `VIDEO (Google Drive):`,
    driveUrl,
    ``,
    `=== INSTAGRAM CAPTION (WITH MCQ — COPY & PASTE) ===`,
    data.instagramCaption,
    ``,
    `=== FIRST PINNED COMMENT (POST RIGHT AFTER UPLOAD) ===`,
    data.pinnedComment,
    ``,
    `=== YOUTUBE SHORTS ===`,
    `Title: ${data.youtubeTitle}`,
    `Description: ${data.youtubeDescription}`,
  ].join("\n");

  if (data.threadId) {
    try {
      const thread = GmailApp.getThreadById(data.threadId);
      if (thread) {
        thread.reply(body);
        return;
      }
    } catch (_) {}
  }

  GmailApp.sendEmail(
    CONFIG.YOUR_EMAIL,
    `${SUBJECT_TAG} READY: ${data.title}`,
    body
  );
}

/**
 * Runs every 5 minutes via Apps Script Time Trigger.
 * Checks for unread replies from you on any [StackTheory Daily] thread
 * and dispatches GitHub Actions accordingly.
 */
function checkEmailReplies() {
  const props = PropertiesService.getScriptProperties();
  const threads = GmailApp.search('subject:"StackTheory Daily" newer_than:2d');

  for (const thread of threads) {
    const messages = thread.getMessages();
    const lastMsg = messages[messages.length - 1];
    const msgId = lastMsg.getId();

    if (props.getProperty("seen_" + msgId)) continue;

    // Strip quoted email history FIRST (Gmail quotes the bot's original email in replies!)
    const rawBody = lastMsg.getPlainBody().trim();
    const cleanReply = rawBody
      .split(/\r?\nOn [\s\S]*?wrote:/i)[0]
      .split(/\r?\n-+\s*Original Message/i)[0]
      .split(/\r?\n>+/)[0]
      .trim();

    if (!cleanReply) continue;

    // Skip if the top (unquoted) message itself is from the bot
    if (
      cleanReply.includes("REPLY TO THIS EMAIL WITH ONE OF:") ||
      cleanReply.includes("New @stacktheory video proposal is ready!") ||
      cleanReply.includes("Your @stacktheory video is rendered") ||
      cleanReply.includes("Got it! Triggered")
    ) {
      continue;
    }

    const upper = cleanReply.toUpperCase();
    let mode = "custom";
    let prompt = cleanReply;

    if (upper === "APPROVE" || upper.startsWith("APPROVE ") || upper === "YES" || upper === "OK") {
      mode = "approve";
      prompt = "";
    } else if (upper === "REJECT" || upper.startsWith("REJECT ") || upper === "NO" || upper === "NEXT") {
      mode = "reject";
      prompt = "";
    }

    const ok = triggerGitHubWorkflow(mode, prompt, thread.getId());
    if (ok) {
      props.setProperty("seen_" + msgId, "1");
      lastMsg.markRead();
    }
  }
}

function triggerGitHubWorkflow(mode, prompt, threadId) {
  const url = `https://api.github.com/repos/${CONFIG.GITHUB_OWNER}/${CONFIG.GITHUB_REPO}/dispatches`;
  const payload = {
    event_type: "stacktheory-action",
    client_payload: {
      mode: mode,
      prompt: prompt,
      threadId: threadId,
    },
  };

  const res = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    headers: {
      Authorization: "Bearer " + CONFIG.GITHUB_TOKEN,
      Accept: "application/vnd.github+json",
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });

  const code = res.getResponseCode();
  Logger.log("GitHub dispatch (" + mode + ") -> HTTP " + code + " " + res.getContentText());
  return code >= 200 && code < 300;
}

function getOrCreateFolder(name) {
  const folders = DriveApp.getFoldersByName(name);
  return folders.hasNext() ? folders.next() : DriveApp.createFolder(name);
}
