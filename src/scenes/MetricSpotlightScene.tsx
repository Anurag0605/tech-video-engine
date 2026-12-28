import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import {
  FONT_BODY,
  FONT_HEADLINE,
  FONT_MONO,
  getThemeTokens,
  getTonePalette,
  MetricSpotlightSceneData,
  VisualPreset,
} from "../types";

interface MetricSpotlightSceneProps {
  data: MetricSpotlightSceneData;
  preset: VisualPreset;
}

const ease = Easing.out(Easing.cubic);

export const MetricSpotlightScene: React.FC<MetricSpotlightSceneProps> = ({
  data,
  preset,
}) => {
  const frame = useCurrentFrame();
  const tokens = getThemeTokens(preset);
  const heroPalette = getTonePalette(data.heroTone ?? "accent", preset);

  const heroReveal = interpolate(frame, [0, 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  return (
    <AbsoluteFill
      style={{
        padding: "175px 76px 460px 76px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 32,
      }}
    >
      {/* Header */}
      <div
        style={{
          opacity: heroReveal,
          transform: `translateY(${interpolate(heroReveal, [0, 1], [14, 0])}px)`,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        {data.kicker && (
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 21,
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: heroPalette.main,
            }}
          >
            {data.kicker}
          </span>
        )}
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
      </div>

      {/* Hero Metric Plate */}
      <div
        style={{
          opacity: heroReveal,
          transform: `scale(${interpolate(heroReveal, [0, 1], [0.96, 1])})`,
          backgroundColor: tokens.surface,
          border: `1.5px solid ${heroPalette.border}`,
          borderTop: `6px solid ${heroPalette.main}`,
          borderRadius: 24,
          padding: "40px 42px",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          gap: 12,
          boxShadow:
            tokens.mode === "light"
              ? "0 16px 36px rgba(23, 25, 27, 0.07)"
              : "0 20px 48px rgba(0, 0, 0, 0.42)",
        }}
      >
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 108,
            fontWeight: 800,
            lineHeight: 1.0,
            letterSpacing: "-0.04em",
            color: heroPalette.main,
          }}
        >
          {data.heroValue}
        </div>
        <div
          style={{
            fontFamily: FONT_BODY,
            fontSize: 30,
            fontWeight: 600,
            color: tokens.text,
            lineHeight: 1.3,
          }}
        >
          {data.heroLabel}
        </div>
      </div>

      {/* Comparison Bars */}
      {data.comparisons && data.comparisons.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {data.comparisons.map((item, idx) => {
            const reveal = interpolate(frame - (10 + idx * 6), [0, 14], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: ease,
            });
            const barAnim = interpolate(frame - (14 + idx * 6), [0, 22], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: ease,
            });
            const palette = getTonePalette(item.tone, preset);

            return (
              <div
                key={`${item.label}-${idx}`}
                style={{
                  opacity: reveal,
                  transform: `translateY(${interpolate(reveal, [0, 1], [14, 0])}px)`,
                  backgroundColor: tokens.surface,
                  border: `1.5px solid ${tokens.borderStrong}`,
                  borderRadius: 16,
                  padding: "20px 26px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: 12,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT_HEADLINE,
                      fontSize: 28,
                      fontWeight: 700,
                      color: tokens.text,
                    }}
                  >
                    {item.label}
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 26,
                      fontWeight: 800,
                      color: palette.main,
                    }}
                  >
                    {item.value}
                  </span>
                </div>

                <div
                  style={{
                    width: "100%",
                    height: 12,
                    borderRadius: 999,
                    backgroundColor: tokens.border,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(4, item.barPercent)) * barAnim}%`,
                      height: "100%",
                      borderRadius: 999,
                      backgroundColor: palette.main,
                    }}
                  />
                </div>

                {item.note && (
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 20,
                      color: tokens.textMuted,
                    }}
                  >
                    {item.note}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </AbsoluteFill>
  );
};
