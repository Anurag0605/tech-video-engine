import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { CheckCircle2, MinusCircle, XCircle } from "lucide-react";
import {
  CompareCard,
  CompareSceneData,
  FONT_BODY,
  FONT_HEADLINE,
  FONT_MONO,
  getThemeTokens,
  getTonePalette,
  VisualPreset,
  WordTiming,
} from "../types";
import { findSpeechCueSec } from "../utils/speechSync";

interface SplitCompareSceneProps {
  data: CompareSceneData;
  preset?: VisualPreset;
  sceneWords?: WordTiming[];
}

const ease = Easing.out(Easing.cubic);

const CardBlock: React.FC<{
  card: CompareCard;
  delay: number;
  preset: VisualPreset;
  isFocused: boolean;
  barStartFrame: number;
}> = ({ card, delay, preset, isFocused, barStartFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tokens = getThemeTokens(preset);
  const palette = getTonePalette(card.tone, preset);

  const reveal = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 16, stiffness: 170 },
  });

  const barReveal = interpolate(frame - barStartFrame, [0, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  const Icon =
    card.tone === "danger" ? XCircle : card.tone === "fast" ? CheckCircle2 : MinusCircle;

  return (
    <div
      style={{
        width: "100%",
        opacity: reveal * (isFocused ? 1 : 0.56),
        transform: `translateY(${interpolate(reveal, [0, 1], [18, 0])}px) scale(${isFocused ? 1.015 : 0.985})`,
        backgroundColor: tokens.surface,
        border: `${isFocused ? 2 : 1.5}px solid ${isFocused ? palette.border : tokens.borderStrong}`,
        borderLeft: `6px solid ${palette.main}`,
        borderRadius: 20,
        padding: "30px 36px",
        display: "flex",
        flexDirection: "column",
        gap: 18,
        boxShadow: isFocused
          ? tokens.mode === "light"
            ? "0 16px 36px rgba(23, 25, 27, 0.09)"
            : "0 20px 44px rgba(0, 0, 0, 0.48)"
          : "none",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Icon size={34} color={palette.main} strokeWidth={2.2} />
          <span
            style={{
              fontFamily: FONT_HEADLINE,
              fontSize: 36,
              fontWeight: 800,
              color: tokens.text,
              letterSpacing: "-0.02em",
            }}
          >
            {card.label}
          </span>
        </div>

        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 22,
            fontWeight: 700,
            color: palette.main,
            backgroundColor: palette.softBg,
            border: `1px solid ${palette.border}`,
            padding: "7px 16px",
            borderRadius: 10,
            whiteSpace: "nowrap",
          }}
        >
          {card.badge}
        </span>
      </div>

      {typeof card.barPercent === "number" && (
        <div
          style={{
            width: "100%",
            height: 10,
            borderRadius: 999,
            backgroundColor: tokens.border,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${card.barPercent * barReveal}%`,
              height: "100%",
              borderRadius: 999,
              backgroundColor: palette.main,
            }}
          />
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {card.points.map((pt, idx) => (
          <div
            key={idx}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              fontFamily: FONT_BODY,
              fontSize: 28,
              fontWeight: 500,
              color: tokens.text,
              lineHeight: 1.35,
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                backgroundColor: palette.main,
                flexShrink: 0,
              }}
            />
            <span>{pt}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SplitCompareScene: React.FC<SplitCompareSceneProps> = ({
  data,
  preset = "editorial-paper",
  sceneWords = [],
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const currentSec = frame / fps;
  const totalSec = durationInFrames / fps;
  const tokens = getThemeTokens(preset);

  const titleReveal = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  // Detect when the narrator talks about top card vs bottom card
  const { topCueSec, bottomCueSec } = useMemo(() => {
    const tCue = findSpeechCueSec(
      sceneWords,
      [data.top.cue ?? "", data.top.label, data.top.badge].filter(Boolean)
    );
    const bCue = findSpeechCueSec(
      sceneWords,
      [data.bottom.cue ?? "", data.bottom.label, data.bottom.badge].filter(Boolean)
    );

    if (tCue !== null && bCue !== null) {
      return { topCueSec: tCue, bottomCueSec: bCue };
    }
    return { topCueSec: 0, bottomCueSec: totalSec * 0.48 };
  }, [sceneWords, data.top.label, data.top.badge, data.bottom.label, data.bottom.badge, totalSec]);

  const bottomFirst = bottomCueSec < topCueSec;
  const switchSec = Math.max(topCueSec, bottomCueSec);
  const topFocused = bottomFirst ? currentSec >= switchSec : currentSec < switchSec;
  const bottomFocused = !topFocused;

  return (
    <AbsoluteFill
      style={{
        padding: "165px 76px 455px 76px",
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "center",
        gap: 28,
      }}
    >
      <h2
        style={{
          margin: 0,
          opacity: titleReveal,
          transform: `translateY(${interpolate(titleReveal, [0, 1], [12, 0])}px)`,
          fontFamily: FONT_HEADLINE,
          fontSize: 52,
          fontWeight: 800,
          color: tokens.text,
          letterSpacing: "-0.03em",
        }}
      >
        {data.title}
      </h2>

      <CardBlock
        card={data.top}
        delay={4}
        preset={preset}
        isFocused={topFocused}
        barStartFrame={Math.max(8, Math.round(topCueSec * fps))}
      />
      <CardBlock
        card={data.bottom}
        delay={10}
        preset={preset}
        isFocused={bottomFocused}
        barStartFrame={Math.max(12, Math.round(bottomCueSec * fps))}
      />
    </AbsoluteFill>
  );
};
