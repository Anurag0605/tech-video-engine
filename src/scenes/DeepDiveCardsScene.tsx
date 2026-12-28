import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import {
  AlertTriangle,
  Box,
  Brain,
  Clock,
  Cpu,
  Database,
  Globe,
  Layers,
  type LucideIcon,
  Server,
  Shield,
  Users,
  Zap,
} from "lucide-react";
import {
  DeepDiveCardsSceneData,
  FONT_BODY,
  FONT_HEADLINE,
  FONT_MONO,
  getThemeTokens,
  getTonePalette,
  IconName,
  VisualPreset,
  WordTiming,
} from "../types";
import { buildItemCueCandidates, resolveSequentialCues } from "../utils/speechSync";

const ICONS: Record<IconName, LucideIcon> = {
  users: Users,
  server: Server,
  database: Database,
  zap: Zap,
  layers: Layers,
  cpu: Cpu,
  shield: Shield,
  globe: Globe,
  box: Box,
  brain: Brain,
  clock: Clock,
  alert: AlertTriangle,
};

interface DeepDiveCardsSceneProps {
  data: DeepDiveCardsSceneData;
  preset: VisualPreset;
  sceneWords?: WordTiming[];
}

const ease = Easing.out(Easing.cubic);

export const DeepDiveCardsScene: React.FC<DeepDiveCardsSceneProps> = ({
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

  // Strictly ordered, never-skipped speech-synced focus for each card
  const itemStarts = useMemo(() => {
    const lists = data.items.map((it) =>
      buildItemCueCandidates({ cue: it.cue, title: it.title, tag: it.badge, detail: it.detail })
    );
    return resolveSequentialCues(sceneWords, lists, totalSec, {
      firstAtZero: true,
      minDwellSec: 1.0,
    }).starts;
  }, [sceneWords, data.items, totalSec]);

  let activeIdx = 0;
  for (let i = 0; i < itemStarts.length; i++) {
    if (currentSec >= itemStarts[i] - 0.15) activeIdx = i;
  }

  return (
    <AbsoluteFill
      style={{
        padding: "165px 76px 460px 76px",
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
              margin: "8px 0 0 0",
              fontFamily: FONT_MONO,
              fontSize: 22,
              color: tokens.textMuted,
            }}
          >
            {data.subtitle}
          </p>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {data.items.map((item, idx) => {
          const reveal = interpolate(frame - idx * 6, [0, 14], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: ease,
          });
          const palette = getTonePalette(item.tone, preset);
          const IconComponent = ICONS[item.icon] ?? Layers;
          const isActive = idx === activeIdx;

          return (
            <div
              key={`${item.title}-${idx}`}
              style={{
                opacity: reveal,
                transform: `translateY(${interpolate(reveal, [0, 1], [16, 0])}px) scale(${isActive ? 1.01 : 1})`,
                backgroundColor: isActive ? tokens.surface : tokens.surfaceAlt,
                border: `1.5px solid ${isActive ? palette.border : tokens.borderStrong}`,
                borderRadius: 20,
                padding: "24px 28px",
                display: "flex",
                alignItems: "flex-start",
                gap: 22,
                boxShadow:
                  isActive
                    ? tokens.mode === "light"
                      ? "0 12px 30px rgba(23, 25, 27, 0.08)"
                      : "0 16px 38px rgba(0, 0, 0, 0.42)"
                    : "none",
              }}
            >
              <div
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 16,
                  backgroundColor: palette.softBg,
                  border: `1.5px solid ${palette.border}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  marginTop: 4,
                }}
              >
                <IconComponent size={30} color={palette.main} strokeWidth={2.2} />
              </div>

              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT_HEADLINE,
                      fontSize: 33,
                      fontWeight: 800,
                      color: tokens.text,
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {item.title}
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 19,
                      fontWeight: 700,
                      color: palette.main,
                      backgroundColor: palette.softBg,
                      padding: "5px 12px",
                      borderRadius: 8,
                    }}
                  >
                    {item.badge}
                  </span>
                </div>

                <div
                  style={{
                    fontFamily: FONT_BODY,
                    fontSize: 26,
                    fontWeight: 500,
                    color: tokens.textMuted,
                    lineHeight: 1.35,
                  }}
                >
                  {item.detail}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
