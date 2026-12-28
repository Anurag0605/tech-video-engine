import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { MessageSquare } from "lucide-react";
import {
  FONT_BODY,
  FONT_HEADLINE,
  FONT_MONO,
  getThemeTokens,
  getTonePalette,
  InterviewHookSceneData,
  VisualPreset,
  WordTiming,
} from "../types";
import { findSpeechCueSec } from "../utils/speechSync";

interface InterviewHookSceneProps {
  data: InterviewHookSceneData;
  handle: string;
  preset: VisualPreset;
  sceneWords?: WordTiming[];
}

const ease = Easing.out(Easing.cubic);

export const InterviewHookScene: React.FC<InterviewHookSceneProps> = ({
  data,
  handle,
  preset,
  sceneWords = [],
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const totalSec = durationInFrames / fps;
  const tokens = getThemeTokens(preset);
  const accentPalette = getTonePalette("accent", preset);
  const fastPalette = getTonePalette("fast", preset);

  const takeawayReveal = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  const cardSpring = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 16, stiffness: 165 },
  });

  // Pop options right as the narrator asks "What is missing?" / "Drop A, B, or C"
  const { optionsCueFrame, ctaCueFrame } = useMemo(() => {
    const optRaw = findSpeechCueSec(sceneWords, ["missing", "drop", "choose", "option", "guess"]);
    const optSec = optRaw ?? totalSec * 0.45;
    const ctaSec =
      findSpeechCueSec(sceneWords, ["pinned", "comment", "answer", "below"], optRaw ?? -Infinity) ??
      totalSec * 0.72;
    return {
      optionsCueFrame: Math.max(14, Math.round(optSec * fps)),
      ctaCueFrame: Math.max(24, Math.round(ctaSec * fps)),
    };
  }, [sceneWords, totalSec, fps]);

  const ctaSpring = spring({
    frame: Math.max(0, frame - ctaCueFrame),
    fps,
    config: { damping: 15, stiffness: 180 },
  });

  const words = data.takeaway.split(" ");

  return (
    <AbsoluteFill
      style={{
        padding: "165px 76px 455px 76px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 26,
      }}
    >
      {/* Crisp 1-line engineering takeaway */}
      <div
        style={{
          opacity: takeawayReveal,
          transform: `translateY(${interpolate(takeawayReveal, [0, 1], [12, 0])}px)`,
          display: "flex",
          flexWrap: "wrap",
          gap: "6px 14px",
        }}
      >
        {words.map((word, idx) => {
          const isHighlight =
            data.highlightWord &&
            word.toLowerCase().replace(/[^a-z0-9]/g, "") ===
              data.highlightWord.toLowerCase().replace(/[^a-z0-9]/g, "");
          return (
            <span
              key={`${word}-${idx}`}
              style={{
                fontFamily: FONT_HEADLINE,
                fontSize: 46,
                fontWeight: 800,
                lineHeight: 1.15,
                letterSpacing: "-0.03em",
                color: isHighlight ? fastPalette.main : tokens.text,
              }}
            >
              {word}
            </span>
          );
        })}
      </div>

      {/* Interview Challenge Card */}
      <div
        style={{
          opacity: cardSpring,
          transform: `translateY(${interpolate(cardSpring, [0, 1], [18, 0])}px)`,
          backgroundColor: tokens.surface,
          border: `1.5px solid ${accentPalette.border}`,
          borderTop: `6px solid ${accentPalette.main}`,
          borderRadius: 22,
          padding: "28px 32px",
          display: "flex",
          flexDirection: "column",
          gap: 18,
          boxShadow:
            tokens.mode === "light"
              ? "0 16px 40px rgba(23, 25, 27, 0.08)"
              : "0 20px 48px rgba(0, 0, 0, 0.45)",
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
              fontFamily: FONT_MONO,
              fontSize: 19,
              fontWeight: 800,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: accentPalette.main,
            }}
          >
            {data.questionLabel || "INTERVIEW QUESTION"}
          </span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 19,
              fontWeight: 700,
              color: tokens.textMuted,
            }}
          >
            {handle}
          </span>
        </div>

        <div
          style={{
            fontFamily: FONT_HEADLINE,
            fontSize: 35,
            fontWeight: 800,
            color: tokens.text,
            lineHeight: 1.24,
            letterSpacing: "-0.02em",
          }}
        >
          {data.question}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {data.options.map((opt, idx) => {
            const optSpring = spring({
              frame: Math.max(0, frame - (optionsCueFrame - 10 + idx * 5)),
              fps,
              config: { damping: 16, stiffness: 185 },
            });
            return (
              <div
                key={`${opt.key}-${idx}`}
                style={{
                  opacity: optSpring,
                  transform: `translateX(${interpolate(optSpring, [0, 1], [16, 0])}px)`,
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  backgroundColor: tokens.surfaceAlt,
                  border: `1.5px solid ${tokens.borderStrong}`,
                  borderRadius: 14,
                  padding: "14px 20px",
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 23,
                    fontWeight: 800,
                    color: accentPalette.main,
                    backgroundColor: accentPalette.softBg,
                    width: 42,
                    height: 42,
                    borderRadius: 10,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  {opt.key}
                </span>
                <span
                  style={{
                    fontFamily: FONT_BODY,
                    fontSize: 27,
                    fontWeight: 600,
                    color: tokens.text,
                    lineHeight: 1.28,
                  }}
                >
                  {opt.text}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pinned Comment CTA */}
      <div
        style={{
          opacity: ctaSpring,
          transform: `translateY(${interpolate(ctaSpring, [0, 1], [12, 0])}px) scale(${interpolate(ctaSpring, [0, 1], [0.96, 1])})`,
          display: "flex",
          alignItems: "center",
          gap: 14,
          backgroundColor: tokens.surface,
          border: `1.5px solid ${fastPalette.border}`,
          borderLeft: `5px solid ${fastPalette.main}`,
          borderRadius: 14,
          padding: "16px 24px",
        }}
      >
        <MessageSquare size={26} color={fastPalette.main} strokeWidth={2.3} />
        <span
          style={{
            fontFamily: FONT_BODY,
            fontSize: 26,
            fontWeight: 700,
            color: tokens.text,
          }}
        >
          {data.cta}
        </span>
      </div>
    </AbsoluteFill>
  );
};
