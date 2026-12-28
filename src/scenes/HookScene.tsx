import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import {
  FONT_HEADLINE,
  FONT_MONO,
  getThemeTokens,
  getTonePalette,
  HookSceneData,
  VisualPreset,
} from "../types";

interface HookSceneProps {
  data: HookSceneData;
  preset?: VisualPreset;
}

const ease = Easing.out(Easing.cubic);

export const HookScene: React.FC<HookSceneProps> = ({
  data,
  preset = "editorial-paper",
}) => {
  const frame = useCurrentFrame();
  const tokens = getThemeTokens(preset);
  const words = data.headline.split(" ");
  const badgePalette = data.badge ? getTonePalette(data.badge.tone, preset) : null;
  const variant = data.variant ?? "editorial";

  const kickerReveal = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  const ruleWidth = interpolate(frame, [4, 20], [0, 110], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  const badgeReveal = interpolate(frame, [16, 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  return (
    <AbsoluteFill
      style={{
        padding: "220px 84px 480px 84px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: variant === "alert-card" ? "center" : "flex-start",
        textAlign: variant === "alert-card" ? "center" : "left",
        gap: 36,
      }}
    >
      {data.kicker && (
        <div
          style={{
            opacity: kickerReveal,
            transform: `translateY(${interpolate(kickerReveal, [0, 1], [14, 0])}px)`,
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              width: ruleWidth * 0.45,
              height: 3,
              backgroundColor: tokens.accentPrimary,
            }}
          />
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: tokens.accentPrimary,
            }}
          >
            {data.kicker}
          </span>
        </div>
      )}

      {/* Editorial kinetic typography — controlled mask reveal */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: variant === "alert-card" ? "center" : "flex-start",
          gap: "12px 20px",
          maxWidth: 910,
        }}
      >
        {words.map((word, idx) => {
          const reveal = interpolate(frame - idx * 2, [0, 11], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: ease,
          });

          const isHighlighted =
            data.highlightWord &&
            word.toLowerCase().replace(/[^a-z0-9]/g, "") ===
              data.highlightWord.toLowerCase().replace(/[^a-z0-9]/g, "");

          return (
            <span
              key={`${word}-${idx}`}
              style={{
                overflow: "hidden",
                display: "inline-block",
                paddingBottom: 6,
              }}
            >
              <span
                style={{
                  fontFamily: FONT_HEADLINE,
                  fontSize: 92,
                  fontWeight: 800,
                  lineHeight: 1.06,
                  letterSpacing: "-0.035em",
                  color: isHighlighted ? tokens.accentPrimary : tokens.text,
                  borderBottom: isHighlighted ? `5px solid ${tokens.accentPrimary}` : "none",
                  opacity: reveal,
                  transform: `translateY(${interpolate(reveal, [0, 1], [32, 0])}px)`,
                  display: "inline-block",
                }}
              >
                {word}
              </span>
            </span>
          );
        })}
      </div>

      {/* Restrained editorial metric callout */}
      {data.badge && badgePalette && (
        <div
          style={{
            opacity: badgeReveal,
            transform: `translateY(${interpolate(badgeReveal, [0, 1], [16, 0])}px)`,
            backgroundColor: tokens.surface,
            border: `1.5px solid ${badgePalette.border}`,
            borderLeft: variant === "stat-split" ? `1.5px solid ${badgePalette.border}` : `6px solid ${badgePalette.main}`,
            borderTop: variant === "stat-split" ? `6px solid ${badgePalette.main}` : `1.5px solid ${badgePalette.border}`,
            borderRadius: 16,
            padding: variant === "stat-split" ? "26px 38px" : "22px 34px",
            display: "flex",
            flexDirection: variant === "stat-split" ? "column" : "row",
            alignItems: variant === "stat-split" ? "flex-start" : "center",
            gap: variant === "stat-split" ? 8 : 24,
            marginTop: 8,
            boxShadow:
              tokens.mode === "light"
                ? "0 10px 30px rgba(23, 25, 27, 0.06)"
                : "0 12px 32px rgba(0, 0, 0, 0.35)",
          }}
        >
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 24,
              fontWeight: 600,
              color: tokens.textMuted,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            {data.badge.label}
          </span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 40,
              fontWeight: 800,
              color: badgePalette.main,
            }}
          >
            {data.badge.value}
          </span>
        </div>
      )}
    </AbsoluteFill>
  );
};
