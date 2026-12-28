import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  Database,
  RefreshCw,
  Server,
  Users,
  Zap,
} from "lucide-react";
import { Background } from "./components/Background";
import { Captions } from "./components/Captions";
import { HandDrawnUnderline } from "./components/HandDrawnAccent";
import { ProgressBar } from "./components/ProgressBar";
import {
  FONT_BODY,
  FONT_HEADLINE,
  FONT_MONO,
  WordTiming,
} from "./types";
import { SYNTAX_COLORS, tokenizeCodeLine } from "./utils/syntaxHighlight";

export type BeatWindow = [number, number];

export interface RedisWorldProps {
  words?: WordTiming[];
  sceneTimings?: { startFrame: number; durationInFrames: number; audioFile?: string }[];
  beatWindows?: BeatWindow[];
  sfxFiles?: { hit?: string; miss?: string; expire?: string };
  totalDurationInFrames?: number;
}

const C = {
  bg: "#0E1116",
  surface: "#161B22",
  surfaceAlt: "#11151C",
  text: "#F3F6FA",
  muted: "#8B949E",
  border: "rgba(243, 246, 250, 0.14)",
  borderStrong: "rgba(243, 246, 250, 0.24)",
  green: "#34D399", // HIT / Fast
  greenSoft: "rgba(52, 211, 153, 0.15)",
  red: "#F43F5E",   // MISS / Slow
  redSoft: "rgba(244, 63, 94, 0.16)",
  blue: "#3B82F6",  // TTL / Focus
  blueSoft: "rgba(59, 130, 246, 0.16)",
};

const easeOut = Easing.out(Easing.cubic);
const easeInOut = Easing.inOut(Easing.cubic);

export const DEFAULT_BEAT_WINDOWS: BeatWindow[] = [
  [0, 120],
  [120, 270],
  [270, 510],
  [510, 930],
  [930, 1170],
  [1170, 1440],
  [1440, 1590],
  [1590, 1740],
];

const CODE_LINES = [
  "const hit = await redis.get(key);",
  "if (hit) return JSON.parse(hit);",
  "const row = await db.findUser(id);",
  "await redis.set(key, row, 'EX', 60);",
  "return row;",
];

function beatProg(frame: number, win: BeatWindow): number {
  const [s, e] = win;
  return Math.max(0, Math.min(1, (frame - s) / Math.max(1, e - s)));
}

/** Smooth 8-frame entry/exit envelope for macro stage transitions */
function stageEnvelope(frame: number, start: number, end: number): number {
  const enter = interpolate(frame, [start, start + 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeOut,
  });
  const exit = interpolate(frame, [end - 7, end], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  return Math.min(enter, exit);
}

export const RedisWorldComposition: React.FC<RedisWorldProps> = ({
  words = [],
  sceneTimings = [],
  beatWindows = DEFAULT_BEAT_WINDOWS,
  sfxFiles = {},
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const [bHook, bProb, bFix, bOne, bProof, bCode, bGotcha, bQuiz] =
    beatWindows.length === 8 ? beatWindows : DEFAULT_BEAT_WINDOWS;

  const inHook = frame >= bHook[0] && frame < bHook[1];
  const inProb = frame >= bProb[0] && frame < bProb[1];
  const inFix = frame >= bFix[0] && frame < bFix[1];
  const inOne = frame >= bOne[0] && frame < bOne[1];
  const inProof = frame >= bProof[0] && frame < bProof[1];
  const inCode = frame >= bCode[0] && frame < bCode[1];
  const inGotcha = frame >= bGotcha[0] && frame < bGotcha[1];
  const inQuiz = frame >= bQuiz[0];

  const inWorld = frame < bProof[0] || inGotcha;

  const pHook = beatProg(frame, bHook);
  const pProb = beatProg(frame, bProb);
  const pFix = beatProg(frame, bFix);
  const pOne = beatProg(frame, bOne);
  const pProof = beatProg(frame, bProof);
  const pCode = beatProg(frame, bCode);
  const pGotcha = beatProg(frame, bGotcha);
  const pQuiz = beatProg(frame, bQuiz);

  // ── CONTINUOUS WORLD CAMERA (smoothly tied to actual audio beat windows) ──
  let camScale = 1.0;
  let camY = 0;

  if (inHook) {
    camScale = interpolate(pHook, [0, 1], [0.96, 1.0], { easing: easeOut });
    camY = interpolate(pHook, [0, 1], [20, 0], { easing: easeOut });
  } else if (inProb) {
    const t = interpolate(pProb, [0, 0.25], [0, 1], { extrapolateRight: "clamp", easing: easeInOut });
    camScale = interpolate(t, [0, 1], [1.0, 1.24]);
    camY = interpolate(t, [0, 1], [0, -290]);
  } else if (inFix) {
    const t = interpolate(pFix, [0, 0.2], [0, 1], { extrapolateRight: "clamp", easing: easeInOut });
    camScale = interpolate(t, [0, 1], [1.24, 0.98]);
    camY = interpolate(t, [0, 1], [-290, 0]);
  } else if (inOne) {
    if (pOne < 0.22) {
      const t = interpolate(pOne, [0, 0.12], [0, 1], { extrapolateRight: "clamp", easing: easeInOut });
      camScale = interpolate(t, [0, 1], [0.98, 1.12]);
      camY = interpolate(t, [0, 1], [0, -40]);
    } else if (pOne < 0.48) {
      const t = interpolate(pOne, [0.22, 0.34], [0, 1], { extrapolateRight: "clamp", easing: easeInOut });
      camScale = interpolate(t, [0, 1], [1.12, 1.15]);
      camY = interpolate(t, [0, 1], [-40, -240]);
    } else if (pOne < 0.78) {
      const t = interpolate(pOne, [0.48, 0.6], [0, 1], { extrapolateRight: "clamp", easing: easeInOut });
      camScale = interpolate(t, [0, 1], [1.15, 1.14]);
      camY = interpolate(t, [0, 1], [-240, -55]);
    } else {
      const t = interpolate(pOne, [0.78, 0.88], [0, 1], { extrapolateRight: "clamp", easing: easeInOut });
      camScale = interpolate(t, [0, 1], [1.14, 1.26]);
      camY = interpolate(t, [0, 1], [-55, -80]);
    }
  } else if (inGotcha) {
    const t = interpolate(pGotcha, [0, 0.22], [0, 1], { extrapolateRight: "clamp", easing: easeInOut });
    camScale = interpolate(t, [0, 1], [1.06, 1.0]);
    camY = interpolate(t, [0, 1], [-80, -35]);
  }

  // Redis drop-in spring (early in Beat 3: Fix)
  const redisDropFrame = bFix[0] + 18;
  const redisVisible = frame >= redisDropFrame;
  const redisDrop = spring({
    frame: Math.max(0, frame - redisDropFrame),
    fps,
    config: { damping: 13, stiffness: 170 },
  });

  // DB Load counter
  const dbLoadPct =
    frame < redisDropFrame
      ? Math.round(interpolate(frame, [0, bProb[1]], [64, 98], { extrapolateRight: "clamp" }))
      : Math.round(interpolate(frame, [redisDropFrame + 15, redisDropFrame + 110], [98, 9], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeOut }));

  const hookLatencyMs = Math.round(interpolate(pHook, [0, 0.9], [120, 480], { extrapolateRight: "clamp", easing: easeOut }));

  // Beat 4 semantic moments (normalized to actual Beat 4 audio length!)
  const missFrame = Math.round(bOne[0] + (bOne[1] - bOne[0]) * 0.13);
  const hitFrame = Math.round(bOne[0] + (bOne[1] - bOne[0]) * 0.64);
  const expireFrame = Math.round(bOne[0] + (bOne[1] - bOne[0]) * 0.94);

  const isMissFlash = inOne && pOne >= 0.12 && pOne < 0.28;
  const isHitFlash = inOne && pOne >= 0.63 && pOne < 0.78;
  const ttlDrainProgress =
    !inOne || pOne < 0.5
      ? 0
      : pOne < 0.78
        ? 1
        : interpolate(pOne, [0.78, 0.95], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const keyExpired = inOne && pOne >= 0.95;

  // Beat 7 Gotcha (Redis restart)
  const isRestarting = inGotcha && pGotcha >= 0.2 && pGotcha < 0.56;
  const keysWiped = inGotcha && pGotcha >= 0.52;
  const restartStartFrame = Math.round(bGotcha[0] + (bGotcha[1] - bGotcha[0]) * 0.2);
  const restartShake =
    frame >= restartStartFrame && frame <= restartStartFrame + 12
      ? Math.sin((frame - restartStartFrame) * 2.8) * 7 * (1 - (frame - restartStartFrame) / 12)
      : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: C.bg }}>
      <Background preset="obsidian-blueprint" />
      <ProgressBar handle="@_stacktheory" category="System Design" preset="obsidian-blueprint" />

      {/* Voiceover audio tracks — each Sequence spans the FULL audio duration (zero clipping!) */}
      {sceneTimings.map((t, idx) =>
        t.audioFile ? (
          <Sequence key={`vo-${idx}`} from={t.startFrame} durationInFrames={t.durationInFrames}>
            <Audio src={staticFile(t.audioFile)} volume={1} />
          </Sequence>
        ) : null
      )}

      {/* Subtle semantic SFX synced to dynamic beat frames */}
      {sfxFiles.miss && (
        <Sequence from={missFrame} durationInFrames={18}>
          <Audio src={staticFile(sfxFiles.miss)} volume={0.18} />
        </Sequence>
      )}
      {sfxFiles.hit && (
        <Sequence from={hitFrame} durationInFrames={18}>
          <Audio src={staticFile(sfxFiles.hit)} volume={0.18} />
        </Sequence>
      )}
      {sfxFiles.expire && (
        <Sequence from={expireFrame} durationInFrames={18}>
          <Audio src={staticFile(sfxFiles.expire)} volume={0.16} />
        </Sequence>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          STAGE A: CONTINUOUS ARCHITECTURAL WORLD (Beats 1, 2, 3, 4 & 7)
         ═══════════════════════════════════════════════════════════════════════ */}
      {inWorld && (
        <AbsoluteFill
          style={{
            padding: "148px 54px 410px 54px",
            overflow: "hidden",
            opacity: inGotcha
              ? stageEnvelope(frame, bGotcha[0], bGotcha[1])
              : frame > bOne[1] - 8
                ? interpolate(frame, [bOne[1] - 8, bOne[1]], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
                : 1,
          }}
        >
          {/* Dynamic Beat Headline (72px+, <= 7 words) */}
          <div style={{ position: "relative", zIndex: 20, marginBottom: 14, minHeight: 150 }}>
            {inHook && (
              <div style={{ fontFamily: FONT_HEADLINE, fontSize: 72, fontWeight: 800, lineHeight: 1.06, letterSpacing: "-0.035em", color: C.text }}>
                Your database isn't slow.
                <br />
                You're{" "}
                <span style={{ color: C.red, display: "inline-block" }}>
                  repeating
                  <div style={{ marginTop: -6 }}>
                    <HandDrawnUnderline color={C.red} startFrame={10} durationFrames={14} width={310} />
                  </div>
                </span>{" "}
                yourself.
              </div>
            )}

            {inProb && (
              <div style={{ fontFamily: FONT_HEADLINE, fontSize: 72, fontWeight: 800, lineHeight: 1.06, letterSpacing: "-0.035em", color: C.text }}>
                Same query. <span style={{ color: C.red }}>Every click.</span>
              </div>
            )}

            {inFix && (
              <div style={{ fontFamily: FONT_HEADLINE, fontSize: 72, fontWeight: 800, lineHeight: 1.06, letterSpacing: "-0.035em", color: C.text }}>
                Put <span style={{ color: C.green }}>Redis</span> right next to your server.
              </div>
            )}

            {inOne && (
              <div style={{ fontFamily: FONT_HEADLINE, fontSize: 72, fontWeight: 800, lineHeight: 1.06, letterSpacing: "-0.035em", color: C.text }}>
                {pOne < 0.6 ? (
                  <>First request: <span style={{ color: C.red }}>MISS</span> → save to RAM.</>
                ) : pOne < 0.78 ? (
                  <>Next request: <span style={{ color: C.green }}>HIT</span> in 0.4 ms.</>
                ) : (
                  <><span style={{ color: C.blue }}>TTL expires</span> → key vanishes.</>
                )}
              </div>
            )}

            {inGotcha && (
              <div style={{ fontFamily: FONT_HEADLINE, fontSize: 72, fontWeight: 800, lineHeight: 1.06, letterSpacing: "-0.035em", color: C.text }}>
                Restart Redis → <span style={{ color: C.red }}>RAM wipes.</span>
              </div>
            )}
          </div>

          {/* World Viewport */}
          <div
            style={{
              position: "relative",
              width: "100%",
              height: 1120,
              borderRadius: 28,
              backgroundColor: C.surfaceAlt,
              border: `1.5px solid ${C.borderStrong}`,
              overflow: "hidden",
              boxShadow: "0 24px 60px rgba(0,0,0,0.5)",
            }}
          >
            <div style={{ position: "absolute", inset: 0, transform: `scale(${camScale}) translateY(${camY}px)`, transformOrigin: "50% 45%" }}>
              <svg width={972} height={1120} style={{ position: "absolute", inset: 0 }}>
                <line x1={486} y1={170} x2={486} y2={268} stroke={C.borderStrong} strokeWidth={4} />
                <line
                  x1={486}
                  y1={415}
                  x2={486}
                  y2={865}
                  stroke={redisVisible && inFix ? C.borderStrong : C.red}
                  strokeWidth={4}
                  strokeDasharray="10 8"
                  opacity={redisVisible && !isMissFlash && !inProb && !inHook ? 0.35 : 0.85}
                />

                {inFix && redisVisible && (
                  <g opacity={redisDrop}>
                    <text x={522} y={488} fill={C.green} fontFamily={FONT_MONO} fontSize={28} fontWeight={800}>
                      CLOSE · 0.4 ms
                    </text>
                    <text x={522} y={760} fill={C.red} fontFamily={FONT_MONO} fontSize={28} fontWeight={800}>
                      FAR · 480 ms (DISK)
                    </text>
                  </g>
                )}

                {/* Flood dots (Beats 1 & 2) */}
                {!redisVisible &&
                  [0, 0.2, 0.4, 0.6, 0.8].map((off, i) => {
                    const t = (frame / 34 + off) % 1;
                    const y = 175 + t * 685;
                    return (
                      <circle key={`flood-${i}`} cx={486 + Math.sin(i * 1.7) * 8} cy={y} r={10} fill={C.red} stroke={C.bg} strokeWidth={3} />
                    );
                  })}

                {/* Early green bounce-back dots (Beat 3) */}
                {inFix &&
                  frame >= redisDropFrame + 16 &&
                  [0, 0.25, 0.5, 0.75].map((off, i) => {
                    const cycle = (frame / 26 + off) % 1;
                    const y = cycle < 0.5 ? 180 + cycle * 2 * 350 : 530 - (cycle - 0.5) * 2 * 350;
                    return (
                      <circle key={`bounce-${i}`} cx={486 + (cycle >= 0.5 ? 22 : -22)} cy={y} r={10} fill={C.green} stroke={C.bg} strokeWidth={3} />
                    );
                  })}

                {/* Beat 4 Single Request Dot (MISS -> DB -> SAVE) */}
                {inOne && pOne < 0.58 && (() => {
                  let dotY = 360;
                  let dotColor = C.blue;
                  if (pOne < 0.14) {
                    dotY = interpolate(pOne, [0, 0.14], [360, 535]);
                    dotColor = C.blue;
                  } else if (pOne < 0.38) {
                    dotY = interpolate(pOne, [0.14, 0.38], [535, 865]);
                    dotColor = C.red;
                  } else {
                    dotY = interpolate(pOne, [0.38, 0.58], [865, 535]);
                    dotColor = C.blue;
                  }
                  return <circle cx={486} cy={dotY} r={14} fill={dotColor} stroke={C.text} strokeWidth={3.5} />;
                })()}

                {/* Beat 4 Second Dot: Instant GREEN HIT */}
                {inOne && pOne >= 0.58 && pOne < 0.78 && (() => {
                  const p = interpolate(pOne, [0.58, 0.76], [0, 1], { extrapolateRight: "clamp" });
                  const dotY = p < 0.5 ? 360 + p * 2 * 175 : 535 - (p - 0.5) * 2 * 355;
                  return <circle cx={486} cy={dotY} r={14} fill={C.green} stroke={C.text} strokeWidth={3.5} />;
                })()}
              </svg>

              {/* USERS */}
              <div style={{ position: "absolute", left: "50%", top: 110, transform: "translateX(-50%)", width: 390, padding: "20px 28px", borderRadius: 20, backgroundColor: C.surface, border: `2px solid ${C.borderStrong}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <Users size={34} color={C.text} />
                  <span style={{ fontFamily: FONT_HEADLINE, fontSize: 36, fontWeight: 800, color: C.text }}>Users</span>
                </div>
                <span style={{ fontFamily: FONT_MONO, fontSize: 28, fontWeight: 700, color: C.muted }}>10k req/s</span>
              </div>

              {/* API SERVER */}
              <div style={{ position: "absolute", left: "50%", top: 335, transform: "translateX(-50%)", width: 390, padding: "20px 28px", borderRadius: 20, backgroundColor: C.surface, border: `2px solid ${C.blue}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <Server size={34} color={C.blue} />
                  <span style={{ fontFamily: FONT_HEADLINE, fontSize: 36, fontWeight: 800, color: C.text }}>API Server</span>
                </div>
                <span style={{ fontFamily: FONT_MONO, fontSize: 26, fontWeight: 700, color: C.blue }}>App</span>
              </div>

              {/* REDIS RAM SHELF */}
              {redisVisible && (
                <div
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: 535,
                    transform: `translateX(calc(-50% + ${restartShake}px)) scale(${interpolate(redisDrop, [0, 1], [0.85, 1])})`,
                    opacity: redisDrop,
                    width: 680,
                    padding: "24px 30px",
                    borderRadius: 22,
                    backgroundColor: C.surface,
                    border: `3px solid ${isRestarting || keysWiped || isMissFlash ? C.red : C.green}`,
                    boxShadow: "0 20px 44px rgba(0,0,0,0.55)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 20,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                    <div style={{ width: 62, height: 62, borderRadius: 16, backgroundColor: isRestarting || isMissFlash ? C.redSoft : C.greenSoft, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {isRestarting ? (
                        <RefreshCw size={34} color={C.red} style={{ transform: `rotate(${(frame - restartStartFrame) * 14}deg)` }} />
                      ) : (
                        <Zap size={34} color={isMissFlash ? C.red : C.green} />
                      )}
                    </div>
                    <div>
                      <div style={{ fontFamily: FONT_HEADLINE, fontSize: 38, fontWeight: 800, color: C.text }}>Redis · RAM Shelf</div>
                      <div style={{ fontFamily: FONT_MONO, fontSize: 26, fontWeight: 700, color: isRestarting || keysWiped || isMissFlash ? C.red : C.green, marginTop: 4 }}>
                        {isRestarting
                          ? "RESTARTING NODE..."
                          : keysWiped
                            ? "0 KEYS · RAM WIPED"
                            : isMissFlash
                              ? "CACHE MISS!"
                              : isHitFlash
                                ? "CACHE HIT · 0.4 ms!"
                                : keyExpired
                                  ? "KEY EXPIRED · EMPTY"
                                  : inOne && pOne >= 0.5
                                    ? "KEY: user:42 (STORED)"
                                    : "0.4 ms · IN-MEMORY"}
                      </div>
                    </div>
                  </div>

                  {inOne && pOne >= 0.5 && (
                    <div style={{ position: "relative", width: 88, height: 88, flexShrink: 0 }}>
                      <svg width={88} height={88} viewBox="0 0 88 88">
                        <circle cx={44} cy={44} r={36} fill="none" stroke={C.border} strokeWidth={8} />
                        <circle
                          cx={44}
                          cy={44}
                          r={36}
                          fill="none"
                          stroke={C.blue}
                          strokeWidth={8}
                          strokeLinecap="round"
                          strokeDasharray={226}
                          strokeDashoffset={226 * (1 - ttlDrainProgress)}
                          transform="rotate(-90 44 44)"
                        />
                      </svg>
                      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT_MONO, fontSize: 22, fontWeight: 800, color: C.blue }}>
                        {Math.round(ttlDrainProgress * 60)}s
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* POSTGRESQL DISK WAREHOUSE */}
              <div
                style={{
                  position: "absolute",
                  left: "50%",
                  top: 875,
                  transform: "translateX(-50%)",
                  width: 680,
                  padding: "24px 30px",
                  borderRadius: 22,
                  backgroundColor: C.surface,
                  border: `3px solid ${inGotcha ? C.green : dbLoadPct > 50 ? C.red : C.borderStrong}`,
                  boxShadow: "0 20px 44px rgba(0,0,0,0.5)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 14,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    <Database size={36} color={inGotcha ? C.green : C.red} />
                    <div>
                      <div style={{ fontFamily: FONT_HEADLINE, fontSize: 38, fontWeight: 800, color: C.text }}>PostgreSQL · Disk</div>
                      <div style={{ fontFamily: FONT_MONO, fontSize: 24, color: inGotcha ? C.green : C.muted }}>
                        {inGotcha ? "SAFE · SOURCE OF TRUTH" : "480 ms · DISK WAREHOUSE"}
                      </div>
                    </div>
                  </div>
                  <div style={{ fontFamily: FONT_MONO, fontSize: 34, fontWeight: 800, color: inGotcha ? C.green : dbLoadPct > 50 ? C.red : C.green }}>
                    {inHook ? `${hookLatencyMs} ms` : inGotcha ? "INTACT" : `${dbLoadPct}% CPU`}
                  </div>
                </div>

                {!inGotcha && (
                  <div style={{ width: "100%", height: 12, borderRadius: 999, backgroundColor: C.border, overflow: "hidden" }}>
                    <div style={{ width: `${dbLoadPct}%`, height: "100%", backgroundColor: dbLoadPct > 50 ? C.red : C.green }} />
                  </div>
                )}

                {inProb && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
                    {[0, 1, 2].map((qIdx) => {
                      const qReveal = spring({
                        frame: Math.max(0, frame - (bProb[0] + 14 + qIdx * 18)),
                        fps,
                        config: { damping: 14, stiffness: 180 },
                      });
                      return (
                        <div key={qIdx} style={{ opacity: qReveal, transform: `translateY(${interpolate(qReveal, [0, 1], [-12, 0])}px)`, fontFamily: FONT_MONO, fontSize: 22, fontWeight: 700, color: C.red, backgroundColor: C.redSoft, border: `1px solid ${C.red}`, borderRadius: 10, padding: "8px 16px", display: "flex", justifyContent: "space-between" }}>
                          <span>SELECT * FROM users WHERE id=42</span>
                          <span>×{qIdx + 1}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* STAGE B: BEAT 5 — PROOF (Latency Race) */}
      {inProof && (() => {
        const env = stageEnvelope(frame, bProof[0], bProof[1]);
        const dbRace = interpolate(pProof, [0.05, 0.55], [0, 96], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeOut });
        const redisRace = interpolate(pProof, [0.05, 0.14], [0, 3], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeOut });
        const badgeSpring = spring({ frame: Math.max(0, frame - (bProof[0] + 65)), fps, config: { damping: 14, stiffness: 170 } });

        return (
          <AbsoluteFill style={{ padding: "160px 64px 410px 64px", justifyContent: "center", gap: 36, opacity: env }}>
            <div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 24, fontWeight: 700, color: C.blue, letterSpacing: "0.1em", textTransform: "uppercase" }}>LATENCY RACE · ILLUSTRATIVE</div>
              <div style={{ fontFamily: FONT_HEADLINE, fontSize: 74, fontWeight: 800, color: C.text, lineHeight: 1.06, letterSpacing: "-0.03em", marginTop: 8 }}>RAM vs Disk Speed</div>
            </div>

            <div style={{ backgroundColor: C.surface, border: `1.5px solid ${C.borderStrong}`, borderRadius: 26, padding: "40px 36px", display: "flex", flexDirection: "column", gap: 36 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontFamily: FONT_HEADLINE, fontSize: 38, fontWeight: 800, color: C.text }}>PostgreSQL (Disk)</span>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 38, fontWeight: 800, color: C.red }}>{Math.round((dbRace / 96) * 480)} ms</span>
                </div>
                <div style={{ width: "100%", height: 34, borderRadius: 12, backgroundColor: C.border, overflow: "hidden" }}>
                  <div style={{ width: `${dbRace}%`, height: "100%", backgroundColor: C.red, borderRadius: 12 }} />
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontFamily: FONT_HEADLINE, fontSize: 38, fontWeight: 800, color: C.text }}>Redis (RAM)</span>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 38, fontWeight: 800, color: C.green }}>0.4 ms</span>
                </div>
                <div style={{ width: "100%", height: 34, borderRadius: 12, backgroundColor: C.border, overflow: "hidden" }}>
                  <div style={{ width: `${Math.max(2.5, redisRace)}%`, height: "100%", backgroundColor: C.green, borderRadius: 12 }} />
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", borderTop: `1.5px solid ${C.borderStrong}`, paddingTop: 14, fontFamily: FONT_MONO, fontSize: 22, color: C.muted }}>
                <span>0 ms</span><span>125 ms</span><span>250 ms</span><span>375 ms</span><span>500 ms</span>
              </div>
            </div>

            <div style={{ opacity: badgeSpring, transform: `scale(${interpolate(badgeSpring, [0, 1], [0.94, 1])})`, backgroundColor: C.greenSoft, border: `2px solid ${C.green}`, borderRadius: 18, padding: "22px 32px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: FONT_MONO, fontSize: 26, fontWeight: 700, color: C.text }}>ILLUSTRATIVE SPEEDUP</span>
              <span style={{ fontFamily: FONT_MONO, fontSize: 42, fontWeight: 800, color: C.green }}>~1,000× Faster</span>
            </div>
          </AbsoluteFill>
        );
      })()}

      {/* STAGE C: BEAT 6 — CODE + SYNCHRONIZED MINI-DIAGRAM */}
      {inCode && (() => {
        const env = stageEnvelope(frame, bCode[0], bCode[1]);
        const activeLine = Math.min(4, Math.floor(pCode * 5));
        return (
          <AbsoluteFill style={{ padding: "155px 54px 410px 54px", justifyContent: "center", gap: 28, opacity: env }}>
            <div style={{ fontFamily: FONT_HEADLINE, fontSize: 72, fontWeight: 800, color: C.text, letterSpacing: "-0.03em", lineHeight: 1.05 }}>5 Lines in Production</div>

            <div style={{ backgroundColor: "#090C10", border: `1.5px solid ${C.borderStrong}`, borderRadius: 22, overflow: "hidden", boxShadow: "0 24px 55px rgba(0,0,0,0.55)" }}>
              <div style={{ padding: "14px 26px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", fontFamily: FONT_MONO, fontSize: 22, color: C.muted }}>
                <span>userService.ts</span>
                <span style={{ color: C.blue }}>CACHE-ASIDE</span>
              </div>
              <div style={{ padding: "20px 0" }}>
                {CODE_LINES.map((line, i) => {
                  const isAct = i === activeLine;
                  return (
                    <div key={i} style={{ display: "flex", alignItems: "center", padding: "12px 24px", backgroundColor: isAct ? C.blueSoft : "transparent", borderLeft: `5px solid ${isAct ? C.blue : "transparent"}`, opacity: isAct ? 1 : 0.34 }}>
                      <span style={{ fontFamily: FONT_MONO, fontSize: 26, color: C.muted, width: 42, flexShrink: 0 }}>{i + 1}</span>
                      <pre style={{ margin: 0, fontFamily: FONT_MONO, fontSize: 32, fontWeight: isAct ? 700 : 500, whiteSpace: "pre-wrap" }}>
                        {tokenizeCodeLine(line).map((tok, ti) => (
                          <span key={ti} style={{ color: SYNTAX_COLORS[tok.kind] }}>{tok.text}</span>
                        ))}
                      </pre>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ backgroundColor: C.surface, border: `1.5px solid ${C.borderStrong}`, borderRadius: 22, padding: "24px 30px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
              {[
                { label: "Server", active: activeLine === 1 || activeLine === 4, color: C.blue },
                { label: "Redis RAM", active: activeLine === 0 || activeLine === 3, color: activeLine === 3 ? C.blue : C.green },
                { label: "PostgreSQL", active: activeLine === 2, color: C.red },
              ].map((m, idx) => (
                <div key={idx} style={{ flex: 1, textAlign: "center", padding: "18px 12px", borderRadius: 16, backgroundColor: m.active ? C.surfaceAlt : "transparent", border: `2.5px solid ${m.active ? m.color : C.border}`, fontFamily: FONT_HEADLINE, fontSize: 30, fontWeight: 800, color: m.active ? m.color : C.muted, transform: `scale(${m.active ? 1.04 : 0.97})` }}>
                  {m.label}
                </div>
              ))}
            </div>
          </AbsoluteFill>
        );
      })()}

      {/* STAGE D: BEAT 8 — QUIZ WITH 3s COUNTDOWN */}
      {inQuiz && (() => {
        const env = interpolate(frame, [bQuiz[0], bQuiz[0] + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeOut });
        const countdownSec = Math.max(0, Math.ceil((1 - pQuiz) * 3.2));
        const ringProg = interpolate(pQuiz, [0.1, 0.92], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

        return (
          <AbsoluteFill style={{ padding: "160px 64px 400px 64px", justifyContent: "center", gap: 30, opacity: env }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: FONT_MONO, fontSize: 26, fontWeight: 800, color: C.blue, letterSpacing: "0.1em" }}>INTERVIEW QUIZ</span>
              <div style={{ position: "relative", width: 84, height: 84 }}>
                <svg width={84} height={84} viewBox="0 0 84 84">
                  <circle cx={42} cy={42} r={34} fill="none" stroke={C.border} strokeWidth={7} />
                  <circle cx={42} cy={42} r={34} fill="none" stroke={C.blue} strokeWidth={7} strokeLinecap="round" strokeDasharray={214} strokeDashoffset={214 * (1 - ringProg)} transform="rotate(-90 42 42)" />
                </svg>
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT_MONO, fontSize: 30, fontWeight: 800, color: C.text }}>
                  {Math.min(3, countdownSec)}
                </div>
              </div>
            </div>

            <div style={{ fontFamily: FONT_HEADLINE, fontSize: 54, fontWeight: 800, color: C.text, lineHeight: 1.15, letterSpacing: "-0.025em" }}>
              A user renames themselves but still sees their old name for 60s. Best fix?
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {[
                { key: "A", text: "Shorten TTL to 1 second" },
                { key: "B", text: "Delete the key after DB update" },
                { key: "C", text: "Add a bigger Redis server" },
              ].map((opt) => (
                <div key={opt.key} style={{ display: "flex", alignItems: "center", gap: 20, backgroundColor: C.surface, border: `2px solid ${C.borderStrong}`, borderRadius: 18, padding: "22px 26px" }}>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 32, fontWeight: 800, color: C.blue, backgroundColor: C.blueSoft, width: 54, height: 54, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    {opt.key}
                  </span>
                  <span style={{ fontFamily: FONT_BODY, fontSize: 36, fontWeight: 700, color: C.text, lineHeight: 1.2 }}>
                    {opt.text}
                  </span>
                </div>
              ))}
            </div>

            <div style={{ fontFamily: FONT_MONO, fontSize: 26, fontWeight: 700, color: C.green, textAlign: "center" }}>
              Drop A, B, or C — answer in pinned comment
            </div>
          </AbsoluteFill>
        );
      })()}

      <Captions words={words} keywords={["Redis", "PostgreSQL", "RAM", "TTL", "HIT", "MISS", "480ms", "0.4ms"]} preset="obsidian-blueprint" />
    </AbsoluteFill>
  );
};
