import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { AlertTriangle, ArrowDown, CheckCircle2, Layers } from "lucide-react";
import {
  FONT_BODY,
  FONT_HEADLINE,
  FONT_MONO,
  getThemeTokens,
  getTonePalette,
  QueueFlowSceneData,
  VisualPreset,
  WordTiming,
} from "../types";
import { findSpeechCueSec } from "../utils/speechSync";

interface QueueFlowSceneProps {
  data: QueueFlowSceneData;
  preset: VisualPreset;
  sceneWords?: WordTiming[];
}

const ease = Easing.out(Easing.cubic);

export const QueueFlowScene: React.FC<QueueFlowSceneProps> = ({
  data,
  preset,
  sceneWords = [],
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const currentSec = frame / fps;
  const totalSec = durationInFrames / fps;
  const tokens = getThemeTokens(preset);

  const fastPalette = getTonePalette("fast", preset);
  const dangerPalette = getTonePalette("danger", preset);
  const accentPalette = getTonePalette("accent", preset);

  const headerReveal = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  // Sync overflow/drop reveal to the exact moment the narrator mentions overflow/drop/429/queue
  const overflowCueSec = useMemo(() => {
    const cue = findSpeechCueSec(sceneWords, [
      "overflow",
      "overflows",
      "drop",
      "drops",
      "dropping",
      "429",
      "reject",
      "exceeds",
      "backpressure",
      "limit",
    ]);
    return cue ?? totalSec * 0.42;
  }, [sceneWords, totalSec]);

  const overflowFrame = Math.max(18, Math.round(overflowCueSec * fps));
  const isOverflowing = frame >= overflowFrame;

  const totalSlots = Math.max(5, Math.min(10, data.bucketCapacity || 8));
  const targetFilled = Math.round(
    totalSlots * Math.min(1, Math.max(0.35, data.fillRatio || 0.85))
  );

  // Fill animates smoothly up to targetFilled right as overflow starts
  const fillProgress = interpolate(frame, [6, overflowFrame + 8], [0.25, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });
  const filledSlots = Math.min(totalSlots, Math.max(1, Math.round(targetFilled * fillProgress)));

  // Single crisp micro-shake when bucket hits overflow
  const shakeX =
    frame >= overflowFrame && frame <= overflowFrame + 8
      ? Math.sin((frame - overflowFrame) * 2.5) * 6 * (1 - (frame - overflowFrame) / 8)
      : 0;

  const dropCardSpring = spring({
    frame: Math.max(0, frame - overflowFrame),
    fps,
    config: { damping: 15, stiffness: 185 },
  });

  // Live ticking dropped counter after overflow begins
  const droppedTick = isOverflowing
    ? Math.min(999, Math.floor((frame - overflowFrame) * 2.4) + 12)
    : 0;

  return (
    <AbsoluteFill
      style={{
        padding: "152px 70px 455px 70px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      {/* Header */}
      <div
        style={{
          width: 940,
          opacity: headerReveal,
          transform: `translateY(${interpolate(headerReveal, [0, 1], [12, 0])}px)`,
          marginBottom: 22,
        }}
      >
        <h2
          style={{
            margin: 0,
            fontFamily: FONT_HEADLINE,
            fontSize: 52,
            fontWeight: 800,
            color: tokens.text,
            letterSpacing: "-0.03em",
          }}
        >
          {data.title}
        </h2>
        {data.subtitle && (
          <p
            style={{
              margin: "6px 0 0 0",
              fontFamily: FONT_MONO,
              fontSize: 22,
              color: tokens.textMuted,
            }}
          >
            {data.subtitle}
          </p>
        )}
      </div>

      {/* Main Studio Plate */}
      <div
        style={{
          position: "relative",
          width: 940,
          height: 880,
          borderRadius: 26,
          backgroundColor: tokens.surfaceAlt,
          border: `1.5px solid ${tokens.borderStrong}`,
          boxShadow:
            tokens.mode === "light"
              ? "0 18px 44px rgba(23, 25, 27, 0.07)"
              : "0 24px 56px rgba(0, 0, 0, 0.45)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "36px 40px 32px 40px",
          boxSizing: "border-box",
        }}
      >
        {/* Subtle dot background */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `radial-gradient(${tokens.gridDot} 1.3px, transparent 1.3px)`,
            backgroundSize: "34px 34px",
            opacity: 0.85,
            pointerEvents: "none",
          }}
        />

        {/* 1. Incoming Traffic Bar (Top) */}
        <div
          style={{
            position: "relative",
            zIndex: 2,
            width: 520,
            backgroundColor: tokens.surface,
            border: `1.5px solid ${accentPalette.border}`,
            borderRadius: 18,
            padding: "18px 26px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Layers size={26} color={accentPalette.main} strokeWidth={2.2} />
            <span
              style={{
                fontFamily: FONT_HEADLINE,
                fontSize: 28,
                fontWeight: 800,
                color: tokens.text,
              }}
            >
              {data.incomingLabel}
            </span>
          </div>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 22,
              fontWeight: 800,
              color: accentPalette.main,
              backgroundColor: accentPalette.softBg,
              padding: "6px 14px",
              borderRadius: 10,
            }}
          >
            {data.incomingRate}
          </span>
        </div>

        {/* Animated incoming flow dots */}
        <div
          style={{
            position: "relative",
            zIndex: 2,
            height: 64,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg width={80} height={64}>
            <line
              x1={40}
              y1={0}
              x2={40}
              y2={58}
              stroke={accentPalette.main}
              strokeWidth={3}
              strokeDasharray="6 6"
            />
            {[0, 0.33, 0.66].map((offset, idx) => {
              const y = ((frame / 22 + offset) % 1) * 56;
              return (
                <circle
                  key={idx}
                  cx={40}
                  cy={y}
                  r={6}
                  fill={accentPalette.main}
                  stroke={tokens.surface}
                  strokeWidth={2}
                />
              );
            })}
          </svg>
        </div>

        {/* 2. Middle Row: Live Bucket + Overflow Spillover Card */}
        <div
          style={{
            position: "relative",
            zIndex: 2,
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 28,
          }}
        >
          {/* Live Bucket / Queue Container */}
          <div
            style={{
              width: 440,
              backgroundColor: tokens.surface,
              border: `2.2px solid ${isOverflowing ? dangerPalette.main : fastPalette.main}`,
              borderRadius: 22,
              padding: "24px 26px",
              transform: `translateX(${shakeX}px)`,
              boxShadow:
                tokens.mode === "light"
                  ? "0 14px 32px rgba(23, 25, 27, 0.09)"
                  : "0 18px 40px rgba(0, 0, 0, 0.5)",
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  fontFamily: FONT_HEADLINE,
                  fontSize: 28,
                  fontWeight: 800,
                  color: tokens.text,
                }}
              >
                {data.bucketLabel}
              </span>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 21,
                  fontWeight: 800,
                  color: isOverflowing ? dangerPalette.main : fastPalette.main,
                }}
              >
                {filledSlots}/{totalSlots}
              </span>
            </div>

            {/* Discrete Visual Queue / Token Slots */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${Math.min(totalSlots, 8)}, 1fr)`,
                gap: 8,
                padding: "14px 12px",
                borderRadius: 14,
                backgroundColor: tokens.bg,
                border: `1px solid ${tokens.borderStrong}`,
              }}
            >
              {Array.from({ length: Math.min(totalSlots, 8) }).map((_, idx) => {
                const active = idx < filledSlots;
                const isDangerSlot = active && isOverflowing && idx >= Math.min(totalSlots, 8) - 2;
                return (
                  <div
                    key={idx}
                    style={{
                      height: 82,
                      borderRadius: 8,
                      backgroundColor: isDangerSlot
                        ? dangerPalette.main
                        : active
                          ? fastPalette.main
                          : tokens.border,
                      opacity: active ? 1 : 0.35,
                    }}
                  />
                );
              })}
            </div>

            {data.callout && (
              <div
                style={{
                  fontFamily: FONT_BODY,
                  fontSize: 22,
                  fontWeight: 600,
                  color: tokens.textMuted,
                  lineHeight: 1.3,
                }}
              >
                {data.callout}
              </div>
            )}
          </div>

          {/* Overflow / Dropped Side Indicator */}
          <div
            style={{
              width: 310,
              opacity: dropCardSpring,
              transform: `translateX(${interpolate(dropCardSpring, [0, 1], [-18, 0])}px) scale(${interpolate(dropCardSpring, [0, 1], [0.94, 1])})`,
              backgroundColor: tokens.surface,
              border: `2px solid ${dangerPalette.border}`,
              borderLeft: `6px solid ${dangerPalette.main}`,
              borderRadius: 20,
              padding: "22px 24px",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <AlertTriangle size={24} color={dangerPalette.main} strokeWidth={2.3} />
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 18,
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: dangerPalette.main,
                }}
              >
                {data.droppedLabel || "OVERFLOW · 429"}
              </span>
            </div>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 42,
                fontWeight: 800,
                color: dangerPalette.main,
                lineHeight: 1.05,
              }}
            >
              {data.droppedCount || `${droppedTick} dropped`}
            </div>
            <div
              style={{
                fontFamily: FONT_BODY,
                fontSize: 21,
                fontWeight: 500,
                color: tokens.textMuted,
              }}
            >
              Rejected immediately to protect backend
            </div>
          </div>
        </div>

        {/* Animated steady outflow */}
        <div
          style={{
            position: "relative",
            zIndex: 2,
            height: 60,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ArrowDown size={34} color={fastPalette.main} strokeWidth={2.5} />
        </div>

        {/* 3. Protected Steady Outflow (Bottom) */}
        <div
          style={{
            position: "relative",
            zIndex: 2,
            width: 520,
            backgroundColor: tokens.surface,
            border: `1.5px solid ${fastPalette.border}`,
            borderLeft: `5px solid ${fastPalette.main}`,
            borderRadius: 18,
            padding: "18px 26px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <CheckCircle2 size={26} color={fastPalette.main} strokeWidth={2.2} />
            <span
              style={{
                fontFamily: FONT_HEADLINE,
                fontSize: 28,
                fontWeight: 800,
                color: tokens.text,
              }}
            >
              {data.outflowLabel}
            </span>
          </div>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 22,
              fontWeight: 800,
              color: fastPalette.main,
              backgroundColor: fastPalette.softBg,
              padding: "6px 14px",
              borderRadius: 10,
            }}
          >
            {data.outflowRate}
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
