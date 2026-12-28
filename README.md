# Tech Video Engine (Zero-Editing Remotion Pipeline)

Turn any System Design, Backend, AI, or DSA JSON file into a rendered `1080×1920` (YouTube Shorts / Instagram Reels) MP4 video with neural voiceover, word-synced captions, and animated architecture diagrams in **1 command**.

## Quickstart (Make a Video in 3 Minutes)

### 1. Render the sample Redis video
```bash
npm run render:redis
```
Outputs:
- `out/redis-cache-explained.mp4` — ready to upload to YouTube Shorts & Instagram Reels
- `out/redis-cache-explained_post.txt` — ready-to-paste title, caption, and hashtags

### 2. Create a new video from any topic
1. Copy the prompt from `GEMINI_PROMPT.md` into a Gemini Gem.
2. Type any topic (e.g., `Load Balancers`, `Kafka vs RabbitMQ`, `How RAG Works`).
3. Save Gemini's JSON output to `topics/load-balancer.json`.
4. Run:
   ```bash
   npm run generate -- topics/load-balancer.json
   ```

### 3. Optional: Live visual preview in browser
```bash
npm run studio
```

## Available Neural Voices (Free via Edge TTS)
Change `"voice"` in any topic JSON:
- `en-US-AndrewNeural` (default — warm, confident male educator)
- `en-US-BrianNeural` (crisp, energetic male)
- `en-US-AvaNeural` (clear, natural female)
- `en-IN-PrabhatNeural` / `en-IN-NeerjaNeural` (Indian English)
