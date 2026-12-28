import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  FONT_BODY,
  FONT_HEADLINE,
  FONT_MONO,
  getThemeTokens,
  getTonePalette,
  TimelineSceneData,
  VisualPreset,
  WordTiming,
} from "../types";
import { buildItemCueCandidates, resolveSequentialCues } from "../utils/speechSync";

interface TimelineSceneProps {
  data: TimelineSceneData;
  preset: VisualPreset;
  sceneWords?: WordTiming[];
}

const ease = Easing.out(Easing.cubic);

export const TimelineScene: React.FC<TimelineSceneProps> = ({
  data,
  preset,
  sceneWords = [],
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const currentSec = frame / fps;
  const totalSec = durationInFrames / fps;
  const tokens = getThemeTokens(preset);

  const headerReveal = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  // Strictly ordered, never-skipped speech-synced start time for each step
  const stepStarts = useMemo(() => {
    const lists = data.steps.map((s) =>
      buildItemCueCandidates({ cue: s.cue, title: s.title, tag: s.tag, detail: s.detail })
    );
    return resolveSequentialCues(sceneWords, lists, totalSec, {
      firstAtZero: true,
      minDwellSec: 1.0,
    }).starts;
  }, [sceneWords, data.steps, totalSec]);

  let activeStepIdx = 0;
  for (let i = 0; i < stepStarts.length; i++) {
    if (currentSec >= stepStarts[i] - 0.15) activeStepIdx = i;
  }

  const railProgress = interpolate(
    activeStepIdx,
    [0, Math.max(1, data.steps.length - 1)],
    [18, 100],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return (
    <AbsoluteFill
      style={{
        padding: "160px 76px 455px 76px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 26,
      }}
    >
      <div
        style={{
          opacity: headerReveal,
          transform: `translateY(${interpolate(headerReveal, [0, 1], [12, 0])}px)`,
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

      {/* Vertical step rail */}
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          gap: 20,
          paddingLeft: 28,
        }}
      >
        {/* Rail track */}
        <div
          style={{
            position: "absolute",
            left: 10,
            top: 28,
            bottom: 28,
            width: 3,
            backgroundColor: tokens.borderStrong,
            borderRadius: 999,
          }}
        />
        {/* Active rail fill */}
        <div
          style={{
            position: "absolute",
            left: 10,
            top: 28,
            width: 3,
            height: `${railProgress}%`,
            maxHeight: "calc(100% - 56px)",
            backgroundColor: tokens.accentPrimary,
            borderRadius: 999,
          }}
        />

        {data.steps.map((item, idx) => {
          const reveal = spring({
            frame: Math.max(0, frame - idx * 5),
            fps,
            config: { damping: 16, stiffness: 170 },
          });

          const isActive = idx === activeStepIdx;
          const isPast = idx < activeStepIdx;
          const palette = getTonePalette(item.tone ?? "accent", preset);

          return (
            <div
              key={`${item.step}-${idx}`}
              style={{
                position: "relative",
                opacity: reveal * (isActive ? 1 : isPast ? 0.72 : 0.48),
                transform: `translateX(${interpolate(reveal, [0, 1], [18, 0])}px) scale(${isActive ? 1.02 : 0.99})`,
                backgroundColor: isActive ? tokens.surface : tokens.surfaceAlt,
                border: `${isActive ? 2 : 1.5}px solid ${isActive ? palette.border : tokens.border}`,
                borderLeft: `5px solid ${isActive || isPast ? palette.main : tokens.borderStrong}`,
                borderRadius: 18,
                padding: "22px 28px",
                display: "flex",
                flexDirection: "column",
                gap: 8,
                boxShadow: isActive
                  ? tokens.mode === "light"
                    ? "0 14px 32px rgba(23, 25, 27, 0.09)"
                    : "0 16px 38px rgba(0, 0, 0, 0.45)"
                  : "none",
              }}
            >
              {/* Node dot on rail */}
              <div
                style={{
                  position: "absolute",
                  left: -26,
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: isActive ? 18 : 14,
                  height: isActive ? 18 : 14,
                  borderRadius: "50%",
                  backgroundColor: isActive || isPast ? palette.main : tokens.bg,
                  border: `3px solid ${isActive || isPast ? palette.main : tokens.borderStrong}`,
                }}
              />

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 21,
                      fontWeight: 800,
                      color: palette.main,
                      backgroundColor: palette.softBg,
                      padding: "4px 12px",
                      borderRadius: 8,
                    }}
                  >
                    {item.step}
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_HEADLINE,
                      fontSize: 32,
                      fontWeight: 800,
                      color: tokens.text,
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {item.title}
                  </span>
                </div>

                {item.tag && (
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 18,
                      fontWeight: 700,
                      color: palette.main,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {item.tag}
                  </span>
                )}
              </div>

              <div
                style={{
                  fontFamily: FONT_BODY,
                  fontSize: 26,
                  fontWeight: 500,
                  color: isActive ? tokens.text : tokens.textMuted,
                  lineHeight: 1.32,
                }}
              >
                {item.detail}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
