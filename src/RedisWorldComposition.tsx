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

export interface RedisWorldProps {
  words?: WordTiming[];
  sceneTimings?: { startFrame: number; durationInFrames: number; audioFile?: string }[];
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

// Beat frame boundaries (30 fps, total 58s = 1740 frames)
export const REDIS_BEATS = {
  hook: [0, 120],        // 0–4s
  problem: [120, 270],   // 4–9s
  fix: [270, 510],       // 9–17s
  oneReq: [510, 930],    // 17–31s
  proof: [930, 1170],    // 31–39s
  code: [1170, 1440],    // 39–48s
  gotcha: [1440, 1590],  // 48–53s
  quiz: [1590, 1740],    // 53–58s
} as const;

const CODE_LINES = [
  "const hit = await redis.get(key);",
  "if (hit) return JSON.parse(hit);",
  "const row = await db.findUser(id);",
  "await redis.set(key, row, 'EX', 60);",
  "return row;",
];

export const RedisWorldComposition: React.FC<RedisWorldProps> = ({
  words = [],
  sceneTimings = [],
  sfxFiles = {},
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Determine which macro visual stage is active
  const inWorld = frame < 930 || (frame >= 1440 && frame < 1590);
  const inProof = frame >= 930 && frame < 1170;
  const inCode = frame >= 1170 && frame < 1440;
  const inQuiz = frame >= 1590;

  // ── CONTINUOUS WORLD CAMERA (Scenes 1–4 & 7) ─────────────────────────────
  // World coordinates: Users (y=190), Server (y=410), Redis RAM Shelf (y=615, CLOSE!), PostgreSQL Disk Warehouse (y=1020, FAR!)
  let camScale = 1.0;
  let camY = 0;

  if (frame < 120) {
    // Scene 1 (Hook): wide establishing shot, gentle push-in
    camScale = interpolate(frame, [0, 120], [0.96, 1.0], { easing: easeOut });
    camY = interpolate(frame, [0, 120], [20, 0], { easing: easeOut });
  } else if (frame < 270) {
    // Scene 2 (Problem): push into PostgreSQL Disk Warehouse
    const p = interpolate(frame, [120, 150], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeInOut });
    camScale = interpolate(p, [0, 1], [1.0, 1.24]);
    camY = interpolate(p, [0, 1], [0, -290]);
  } else if (frame < 510) {
    // Scene 3 (Fix): pull back out to full system as Redis drops in between Server & DB
    const p = interpolate(frame, [270, 305], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeInOut });
    camScale = interpolate(p, [0, 1], [1.24, 0.98]);
    camY = interpolate(p, [0, 1], [-290, 0]);
  } else if (frame < 930) {
    // Scene 4 (One Request):
    // 510–600: focus Redis (MISS), 600–710: pan down to PostgreSQL, 710–820: pan back to Redis (SAVE + HIT), 820–930: push into TTL ring draining
    if (frame < 600) {
      const p = interpolate(frame, [510, 540], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeInOut });
      camScale = interpolate(p, [0, 1], [0.98, 1.12]);
      camY = interpolate(p, [0, 1], [0, -40]);
    } else if (frame < 710) {
      const p = interpolate(frame, [600, 645], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeInOut });
      camScale = interpolate(p, [0, 1], [1.12, 1.15]);
      camY = interpolate(p, [0, 1], [-40, -240]);
    } else if (frame < 835) {
      const p = interpolate(frame, [710, 745], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeInOut });
      camScale = interpolate(p, [0, 1], [1.15, 1.14]);
      camY = interpolate(p, [0, 1], [-240, -55]);
    } else {
      const p = interpolate(frame, [835, 865], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeInOut });
      camScale = interpolate(p, [0, 1], [1.14, 1.28]);
      camY = interpolate(p, [0, 1], [-55, -80]);
    }
  } else if (frame >= 1440 && frame < 1590) {
    // Scene 7 (Gotcha): push into Redis restarting while PostgreSQL stays solid below
    const p = interpolate(frame, [1440, 1470], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeInOut });
    camScale = interpolate(p, [0, 1], [1.06, 1.0]);
    camY = interpolate(p, [0, 1], [-80, -35]);
  }

  // Redis drop-in spring (Scene 3, frame 295)
  const redisVisible = frame >= 292;
  const redisDrop = spring({
    frame: Math.max(0, frame - 292),
    fps,
    config: { damping: 13, stiffness: 170 },
  });

  // DB Load counter (climbs in Hook/Problem, drops dramatically when Redis arrives!)
  const dbLoadPct =
    frame < 292
      ? Math.round(interpolate(frame, [0, 260], [64, 98], { extrapolateRight: "clamp" }))
      : Math.round(interpolate(frame, [310, 420], [98, 9], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeOut }));

  // Hook latency counter
  const hookLatencyMs = Math.round(
    interpolate(frame, [0, 110], [120, 480], { extrapolateRight: "clamp", easing: easeOut })
  );

  // Scene 4 single-request tracking
  const isMissFlash = frame >= 560 && frame < 630;
  const isHitFlash = frame >= 775 && frame < 835;
  const ttlDrainProgress =
    frame < 720
      ? 0
      : frame < 840
        ? 1
        : interpolate(frame, [840, 915], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const keyExpired = frame >= 915;

  // Scene 7 Redis restart state
  const isRestarting = frame >= 1475 && frame < 1530;
  const keysWiped = frame >= 1520 && frame < 1590;
  const restartShake =
    frame >= 1475 && frame <= 1487
      ? Math.sin((frame - 1475) * 2.8) * 7 * (1 - (frame - 1475) / 12)
      : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: C.bg }}>
      <Background preset="obsidian-blueprint" />
      <ProgressBar handle="@_stacktheory" category="System Design" preset="obsidian-blueprint" />

      {/* Voiceover audio tracks */}
      {sceneTimings.map((t, idx) =>
        t.audioFile ? (
          <Sequence key={`vo-${idx}`} from={t.startFrame} durationInFrames={t.durationInFrames}>
            <Audio src={staticFile(t.audioFile)} volume={1} />
          </Sequence>
        ) : null
      )}

      {/* Subtle semantic SFX (Hit, Miss, Expire) */}
      {sfxFiles.miss && (
        <Sequence from={560} durationInFrames={20}>
          <Audio src={staticFile(sfxFiles.miss)} volume={0.22} />
        </Sequence>
      )}
      {sfxFiles.hit && (
        <Sequence from={775} durationInFrames={20}>
          <Audio src={staticFile(sfxFiles.hit)} volume={0.22} />
        </Sequence>
      )}
      {sfxFiles.expire && (
        <Sequence from={912} durationInFrames={20}>
          <Audio src={staticFile(sfxFiles.expire)} volume={0.2} />
        </Sequence>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          STAGE A: CONTINUOUS ARCHITECTURAL WORLD (Scenes 1, 2, 3, 4, 7)
         ═══════════════════════════════════════════════════════════════════════ */}
      {inWorld && (
        <AbsoluteFill style={{ padding: "148px 54px 410px 54px", overflow: "hidden" }}>
          {/* Dynamic Beat Headline (72px+, concise <= 7 words) */}
          <div style={{ position: "relative", zIndex: 20, marginBottom: 14, minHeight: 150 }}>
            {frame < 120 && (
              <div>
                <div
                  style={{
                    fontFamily: FONT_HEADLINE,
                    fontSize: 72,
                    fontWeight: 800,
                    lineHeight: 1.06,
                    letterSpacing: "-0.035em",
                    color: C.text,
                  }}
                >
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
              </div>
            )}

            {frame >= 120 && frame < 270 && (
              <div
                style={{
                  fontFamily: FONT_HEADLINE,
                  fontSize: 72,
                  fontWeight: 800,
                  lineHeight: 1.06,
                  letterSpacing: "-0.035em",
                  color: C.text,
                }}
              >
                Same query. <span style={{ color: C.red }}>Every click.</span>
              </div>
            )}

            {frame >= 270 && frame < 510 && (
              <div
                style={{
                  fontFamily: FONT_HEADLINE,
                  fontSize: 72,
                  fontWeight: 800,
                  lineHeight: 1.06,
                  letterSpacing: "-0.035em",
                  color: C.text,
                }}
              >
                Put <span style={{ color: C.green }}>Redis</span> right next to your server.
              </div>
            )}

            {frame >= 510 && frame < 930 && (
              <div
                style={{
                  fontFamily: FONT_HEADLINE,
                  fontSize: 72,
                  fontWeight: 800,
                  lineHeight: 1.06,
                  letterSpacing: "-0.035em",
                  color: C.text,
                }}
              >
                {frame < 755 ? (
                  <>
                    First request: <span style={{ color: C.red }}>MISS</span> → save to RAM.
                  </>
                ) : frame < 840 ? (
                  <>
                    Next request: <span style={{ color: C.green }}>HIT</span> in 0.4 ms.
                  </>
                ) : (
                  <>
                    <span style={{ color: C.blue }}>TTL expires</span> → key vanishes.
                  </>
                )}
              </div>
            )}

            {frame >= 1440 && frame < 1590 && (
              <div
                style={{
                  fontFamily: FONT_HEADLINE,
                  fontSize: 72,
                  fontWeight: 800,
                  lineHeight: 1.06,
                  letterSpacing: "-0.035em",
                  color: C.text,
                }}
              >
                Restart Redis → <span style={{ color: C.red }}>RAM wipes.</span>
              </div>
            )}
          </div>

          {/* World Viewport (fills 65% of safe area, camera moves inside) */}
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
            {/* Camera Transform Container */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                transform: `scale(${camScale}) translateY(${camY}px)`,
                transformOrigin: "50% 45%",
              }}
            >
              {/* Distance Track SVG (Distance = Latency!) */}
              <svg width={972} height={1120} style={{ position: "absolute", inset: 0 }}>
                {/* Users -> Server */}
                <line x1={486} y1={170} x2={486} y2={268} stroke={C.borderStrong} strokeWidth={4} />
                {/* Server -> PostgreSQL (LONG DISTANCE = 480ms) */}
                <line
                  x1={486}
                  y1={415}
                  x2={486}
                  y2={865}
                  stroke={frame >= 292 && frame < 510 ? C.borderStrong : C.red}
                  strokeWidth={4}
                  strokeDasharray="10 8"
                  opacity={frame >= 292 && !isMissFlash && frame < 600 ? 0.35 : 0.85}
                />

                {/* Distance ruler annotation */}
                {frame >= 292 && frame < 510 && (
                  <g opacity={redisDrop}>
                    <text x={522} y={488} fill={C.green} fontFamily={FONT_MONO} fontSize={28} fontWeight={800}>
                      CLOSE · 0.4 ms
                    </text>
                    <text x={522} y={760} fill={C.red} fontFamily={FONT_MONO} fontSize={28} fontWeight={800}>
                      FAR · 480 ms (DISK)
                    </text>
                  </g>
                )}

                {/* Animated Request Dots — Scene 1 & 2 (Flooding DB in RED!) */}
                {frame < 292 &&
                  [0, 0.2, 0.4, 0.6, 0.8].map((off, i) => {
                    const t = (frame / 34 + off) % 1;
                    const y = 175 + t * 685;
                    return (
                      <circle
                        key={`flood-${i}`}
                        cx={486 + Math.sin(i * 1.7) * 8}
                        cy={y}
                        r={10}
                        fill={C.red}
                        stroke={C.bg}
                        strokeWidth={3}
                      />
                    );
                  })}

                {/* Animated Request Dots — Scene 3 (Bouncing back EARLY at Redis in GREEN!) */}
                {frame >= 310 &&
                  frame < 510 &&
                  [0, 0.25, 0.5, 0.75].map((off, i) => {
                    const cycle = (frame / 26 + off) % 1;
                    // Travels down to Redis (y=535) and bounces right back up to Users!
                    const y = cycle < 0.5 ? 180 + (cycle * 2) * 350 : 530 - ((cycle - 0.5) * 2) * 350;
                    return (
                      <circle
                        key={`bounce-${i}`}
                        cx={486 + (cycle >= 0.5 ? 22 : -22)}
                        cy={y}
                        r={10}
                        fill={C.green}
                        stroke={C.bg}
                        strokeWidth={3}
                      />
                    );
                  })}

                {/* Scene 4 Single Request Dot Journey */}
                {frame >= 510 && frame < 755 && (() => {
                  let dotY = 360;
                  let dotColor = C.blue;
                  if (frame < 565) {
                    dotY = interpolate(frame, [510, 565], [360, 535]);
                    dotColor = C.blue;
                  } else if (frame < 670) {
                    dotY = interpolate(frame, [565, 670], [535, 865]);
                    dotColor = C.red; // MISS -> long slow trip to DB!
                  } else {
                    dotY = interpolate(frame, [670, 745], [865, 535]);
                    dotColor = C.blue; // Returning row to save in Redis!
                  }
                  return (
                    <circle
                      cx={486}
                      cy={dotY}
                      r={14}
                      fill={dotColor}
                      stroke={C.text}
                      strokeWidth={3.5}
                    />
                  );
                })()}

                {/* Scene 4 Second Dot: Instant GREEN HIT! */}
                {frame >= 755 && frame < 830 && (() => {
                  const p = interpolate(frame, [755, 815], [0, 1], { extrapolateRight: "clamp" });
                  const dotY = p < 0.5 ? 360 + (p * 2) * 175 : 535 - ((p - 0.5) * 2) * 355;
                  return (
                    <circle
                      cx={486}
                      cy={dotY}
                      r={14}
                      fill={C.green}
                      stroke={C.text}
                      strokeWidth={3.5}
                    />
                  );
                })()}
              </svg>

              {/* NODE 1: USERS (y=110) */}
              <div
                style={{
                  position: "absolute",
                  left: "50%",
                  top: 110,
                  transform: "translateX(-50%)",
                  width: 390,
                  padding: "20px 28px",
                  borderRadius: 20,
                  backgroundColor: C.surface,
                  border: `2px solid ${C.borderStrong}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <Users size={34} color={C.text} />
                  <span style={{ fontFamily: FONT_HEADLINE, fontSize: 36, fontWeight: 800, color: C.text }}>
                    Users
                  </span>
                </div>
                <span style={{ fontFamily: FONT_MONO, fontSize: 28, fontWeight: 700, color: C.muted }}>
                  10k req/s
                </span>
              </div>

              {/* NODE 2: API SERVER (y=335) */}
              <div
                style={{
                  position: "absolute",
                  left: "50%",
                  top: 335,
                  transform: "translateX(-50%)",
                  width: 390,
                  padding: "20px 28px",
                  borderRadius: 20,
                  backgroundColor: C.surface,
                  border: `2px solid ${C.blue}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <Server size={34} color={C.blue} />
                  <span style={{ fontFamily: FONT_HEADLINE, fontSize: 36, fontWeight: 800, color: C.text }}>
                    API Server
                  </span>
                </div>
                <span style={{ fontFamily: FONT_MONO, fontSize: 26, fontWeight: 700, color: C.blue }}>
                  App
                </span>
              </div>

              {/* NODE 3: REDIS RAM SHELF (Drops in at Scene 3, CLOSE to Server! y=535) */}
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
                    border: `3px solid ${
                      isRestarting || keysWiped
                        ? C.red
                        : isMissFlash
                          ? C.red
                          : isHitFlash
                            ? C.green
                            : C.green
                    }`,
                    boxShadow: "0 20px 44px rgba(0,0,0,0.55)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 20,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                    <div
                      style={{
                        width: 62,
                        height: 62,
                        borderRadius: 16,
                        backgroundColor: isRestarting || isMissFlash ? C.redSoft : C.greenSoft,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {isRestarting ? (
                        <RefreshCw
                          size={34}
                          color={C.red}
                          style={{ transform: `rotate(${(frame - 1475) * 14}deg)` }}
                        />
                      ) : (
                        <Zap size={34} color={isMissFlash ? C.red : C.green} />
                      )}
                    </div>
                    <div>
                      <div style={{ fontFamily: FONT_HEADLINE, fontSize: 38, fontWeight: 800, color: C.text }}>
                        Redis · RAM Shelf
                      </div>
                      <div
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 26,
                          fontWeight: 700,
                          color: isRestarting || keysWiped || isMissFlash ? C.red : C.green,
                          marginTop: 4,
                        }}
                      >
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
                                  : frame >= 720 && frame < 915
                                    ? "KEY: user:42 (STORED)"
                                    : "0.4 ms · IN-MEMORY"}
                      </div>
                    </div>
                  </div>

                  {/* Live Cobalt TTL Ring (Scene 4) */}
                  {frame >= 715 && frame < 930 && (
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
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontFamily: FONT_MONO,
                          fontSize: 22,
                          fontWeight: 800,
                          color: C.blue,
                        }}
                      >
                        {Math.round(ttlDrainProgress * 60)}s
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* NODE 4: POSTGRESQL DISK WAREHOUSE (FAR DOWN! y=875) */}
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
                  border: `3px solid ${
                    frame >= 1440 ? C.green : dbLoadPct > 50 ? C.red : C.borderStrong
                  }`,
                  boxShadow: "0 20px 44px rgba(0,0,0,0.5)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 14,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    <Database size={36} color={frame >= 1440 ? C.green : C.red} />
                    <div>
                      <div style={{ fontFamily: FONT_HEADLINE, fontSize: 38, fontWeight: 800, color: C.text }}>
                        PostgreSQL · Disk
                      </div>
                      <div style={{ fontFamily: FONT_MONO, fontSize: 24, color: frame >= 1440 ? C.green : C.muted }}>
                        {frame >= 1440 ? "SAFE · SOURCE OF TRUTH" : "480 ms · DISK WAREHOUSE"}
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 34,
                      fontWeight: 800,
                      color: frame >= 1440 ? C.green : dbLoadPct > 50 ? C.red : C.green,
                    }}
                  >
                    {frame < 120 ? `${hookLatencyMs} ms` : frame >= 1440 ? "INTACT" : `${dbLoadPct}% CPU`}
                  </div>
                </div>

                {/* Live CPU Load Bar */}
                {frame < 1440 && (
                  <div style={{ width: "100%", height: 12, borderRadius: 999, backgroundColor: C.border, overflow: "hidden" }}>
                    <div
                      style={{
                        width: `${dbLoadPct}%`,
                        height: "100%",
                        backgroundColor: dbLoadPct > 50 ? C.red : C.green,
                      }}
                    />
                  </div>
                )}

                {/* Scene 2 (Problem): Stacked identical query plates piling up! */}
                {frame >= 120 && frame < 270 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
                    {[0, 1, 2].map((qIdx) => {
                      const qReveal = spring({
                        frame: Math.max(0, frame - (135 + qIdx * 18)),
                        fps,
                        config: { damping: 14, stiffness: 180 },
                      });
                      return (
                        <div
                          key={qIdx}
                          style={{
                            opacity: qReveal,
                            transform: `translateY(${interpolate(qReveal, [0, 1], [-12, 0])}px)`,
                            fontFamily: FONT_MONO,
                            fontSize: 22,
                            fontWeight: 700,
                            color: C.red,
                            backgroundColor: C.redSoft,
                            border: `1px solid ${C.red}`,
                            borderRadius: 10,
                            padding: "8px 16px",
                            display: "flex",
                            justifyContent: "space-between",
                          }}
                        >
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

      {/* ═══════════════════════════════════════════════════════════════════════
          STAGE B: SCENE 5 — PROOF (Animated Latency Race, 31–39s, f930–1170)
         ═══════════════════════════════════════════════════════════════════════ */}
      {inProof && (() => {
        const local = frame - 930;
        const dbRace = interpolate(local, [12, 110], [0, 96], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeOut });
        const redisRace = interpolate(local, [12, 22], [0, 3], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: easeOut });
        const badgeSpring = spring({ frame: Math.max(0, local - 70), fps, config: { damping: 14, stiffness: 170 } });

        return (
          <AbsoluteFill style={{ padding: "160px 64px 410px 64px", justifyContent: "center", gap: 36 }}>
            <div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 24, fontWeight: 700, color: C.blue, letterSpacing: "0.1em", textTransform: "uppercase" }}>
                LATENCY RACE · ILLUSTRATIVE
              </div>
              <div style={{ fontFamily: FONT_HEADLINE, fontSize: 74, fontWeight: 800, color: C.text, lineHeight: 1.06, letterSpacing: "-0.03em", marginTop: 8 }}>
                RAM vs Disk Speed
              </div>
            </div>

            <div style={{ backgroundColor: C.surface, border: `1.5px solid ${C.borderStrong}`, borderRadius: 26, padding: "40px 36px", display: "flex", flexDirection: "column", gap: 36 }}>
              {/* Bar 1: PostgreSQL Disk */}
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontFamily: FONT_HEADLINE, fontSize: 38, fontWeight: 800, color: C.text }}>PostgreSQL (Disk)</span>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 38, fontWeight: 800, color: C.red }}>{Math.round((dbRace / 96) * 480)} ms</span>
                </div>
                <div style={{ width: "100%", height: 34, borderRadius: 12, backgroundColor: C.border, overflow: "hidden" }}>
                  <div style={{ width: `${dbRace}%`, height: "100%", backgroundColor: C.red, borderRadius: 12 }} />
                </div>
              </div>

              {/* Bar 2: Redis RAM */}
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontFamily: FONT_HEADLINE, fontSize: 38, fontWeight: 800, color: C.text }}>Redis (RAM)</span>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 38, fontWeight: 800, color: C.green }}>0.4 ms</span>
                </div>
                <div style={{ width: "100%", height: 34, borderRadius: 12, backgroundColor: C.border, overflow: "hidden" }}>
                  <div style={{ width: `${Math.max(2.5, redisRace)}%`, height: "100%", backgroundColor: C.green, borderRadius: 12 }} />
                </div>
              </div>

              {/* Accurate 0–500 ms axis */}
              <div style={{ display: "flex", justifyContent: "space-between", borderTop: `1.5px solid ${C.borderStrong}`, paddingTop: 14, fontFamily: FONT_MONO, fontSize: 22, color: C.muted }}>
                <span>0 ms</span>
                <span>125 ms</span>
                <span>250 ms</span>
                <span>375 ms</span>
                <span>500 ms</span>
              </div>
            </div>

            <div
              style={{
                opacity: badgeSpring,
                transform: `scale(${interpolate(badgeSpring, [0, 1], [0.94, 1])})`,
                backgroundColor: C.greenSoft,
                border: `2px solid ${C.green}`,
                borderRadius: 18,
                padding: "22px 32px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={{ fontFamily: FONT_MONO, fontSize: 26, fontWeight: 700, color: C.text }}>ILLUSTRATIVE SPEEDUP</span>
              <span style={{ fontFamily: FONT_MONO, fontSize: 42, fontWeight: 800, color: C.green }}>~1,000× Faster</span>
            </div>
          </AbsoluteFill>
        );
      })()}

      {/* ═══════════════════════════════════════════════════════════════════════
          STAGE C: SCENE 6 — CODE + LIVE MINI-DIAGRAM (39–48s, f1170–1440)
         ═══════════════════════════════════════════════════════════════════════ */}
      {inCode && (() => {
        const local = frame - 1170;
        const activeLine = Math.min(4, Math.floor(local / 52)); // walks lines 0..4 cleanly
        return (
          <AbsoluteFill style={{ padding: "155px 54px 410px 54px", justifyContent: "center", gap: 28 }}>
            <div style={{ fontFamily: FONT_HEADLINE, fontSize: 72, fontWeight: 800, color: C.text, letterSpacing: "-0.03em", lineHeight: 1.05 }}>
              5 Lines in Production
            </div>

            {/* Large 34px Syntax-Highlighted Code Block */}
            <div style={{ backgroundColor: "#090C10", border: `1.5px solid ${C.borderStrong}`, borderRadius: 22, overflow: "hidden", boxShadow: "0 24px 55px rgba(0,0,0,0.55)" }}>
              <div style={{ padding: "14px 26px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", fontFamily: FONT_MONO, fontSize: 22, color: C.muted }}>
                <span>userService.ts</span>
                <span style={{ color: C.blue }}>CACHE-ASIDE</span>
              </div>
              <div style={{ padding: "20px 0" }}>
                {CODE_LINES.map((line, i) => {
                  const isAct = i === activeLine;
                  return (
                    <div
                      key={i}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        padding: "12px 24px",
                        backgroundColor: isAct ? C.blueSoft : "transparent",
                        borderLeft: `5px solid ${isAct ? C.blue : "transparent"}`,
                        opacity: isAct ? 1 : 0.34,
                      }}
                    >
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

            {/* Synchronized Live Mini-Diagram performing the active code line */}
            <div style={{ backgroundColor: C.surface, border: `1.5px solid ${C.borderStrong}`, borderRadius: 22, padding: "24px 30px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
              {[
                { label: "Server", active: activeLine === 1 || activeLine === 4, color: C.blue },
                { label: "Redis RAM", active: activeLine === 0 || activeLine === 3, color: activeLine === 3 ? C.blue : C.green },
                { label: "PostgreSQL", active: activeLine === 2, color: C.red },
              ].map((m, idx) => (
                <div
                  key={idx}
                  style={{
                    flex: 1,
                    textAlign: "center",
                    padding: "18px 12px",
                    borderRadius: 16,
                    backgroundColor: m.active ? C.surfaceAlt : "transparent",
                    border: `2.5px solid ${m.active ? m.color : C.border}`,
                    fontFamily: FONT_HEADLINE,
                    fontSize: 30,
                    fontWeight: 800,
                    color: m.active ? m.color : C.muted,
                    transform: `scale(${m.active ? 1.04 : 0.97})`,
                  }}
                >
                  {m.label}
                </div>
              ))}
            </div>
          </AbsoluteFill>
        );
      })()}

      {/* ═══════════════════════════════════════════════════════════════════════
          STAGE D: SCENE 8 — QUIZ WITH 3s COUNTDOWN (53–58s, f1590–1740)
         ═══════════════════════════════════════════════════════════════════════ */}
      {inQuiz && (() => {
        const local = frame - 1590;
        const countdownSec = Math.max(0, Math.ceil((120 - local) / 30)); // 3s countdown
        const ringProg = interpolate(local, [30, 120], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

        return (
          <AbsoluteFill style={{ padding: "160px 64px 400px 64px", justifyContent: "center", gap: 30 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: FONT_MONO, fontSize: 26, fontWeight: 800, color: C.blue, letterSpacing: "0.1em" }}>
                INTERVIEW QUIZ
              </span>
              {/* Live 3-second countdown ring */}
              <div style={{ position: "relative", width: 84, height: 84 }}>
                <svg width={84} height={84} viewBox="0 0 84 84">
                  <circle cx={42} cy={42} r={34} fill="none" stroke={C.border} strokeWidth={7} />
                  <circle
                    cx={42}
                    cy={42}
                    r={34}
                    fill="none"
                    stroke={C.blue}
                    strokeWidth={7}
                    strokeLinecap="round"
                    strokeDasharray={214}
                    strokeDashoffset={214 * (1 - ringProg)}
                    transform="rotate(-90 42 42)"
                  />
                </svg>
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT_MONO, fontSize: 30, fontWeight: 800, color: C.text }}>
                  {Math.min(3, countdownSec)}
                </div>
              </div>
            </div>

            <div style={{ fontFamily: FONT_HEADLINE, fontSize: 54, fontWeight: 800, color: C.text, lineHeight: 1.15, letterSpacing: "-0.025em" }}>
              A user renames themselves but still sees their old name for 60s. Best fix?
            </div>

            {/* All 3 options shown together at >= 36px */}
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {[
                { key: "A", text: "Shorten TTL to 1 second" },
                { key: "B", text: "Delete the key after DB update" },
                { key: "C", text: "Add a bigger Redis server" },
              ].map((opt) => (
                <div
                  key={opt.key}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 20,
                    backgroundColor: C.surface,
                    border: `2px solid ${C.borderStrong}`,
                    borderRadius: 18,
                    padding: "22px 26px",
                  }}
                >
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

      <Captions
        words={words}
        keywords={["Redis", "PostgreSQL", "RAM", "TTL", "HIT", "MISS", "480ms", "0.4ms"]}
        preset="obsidian-blueprint"
      />
    </AbsoluteFill>
  );
};
