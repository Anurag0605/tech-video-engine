import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { Bookmark } from "lucide-react";
import {
  FONT_BODY,
  FONT_HEADLINE,
  FONT_MONO,
  getThemeTokens,
  OutroSceneData,
  VisualPreset,
} from "../types";

interface PayoffOutroSceneProps {
  data: OutroSceneData;
  handle: string;
  preset?: VisualPreset;
}

const ease = Easing.out(Easing.cubic);

export const PayoffOutroScene: React.FC<PayoffOutroSceneProps> = ({
  data,
  handle,
  preset = "editorial-paper",
}) => {
  const frame = useCurrentFrame();
  const tokens = getThemeTokens(preset);
  const words = data.punchline.split(" ");

  const ctaReveal = interpolate(frame, [16, 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  return (
    <AbsoluteFill
      style={{
        padding: "210px 84px 460px 84px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "flex-start",
        gap: 40,
      }}
    >
      <div
        style={{
          width: 72,
          height: 4,
          backgroundColor: tokens.accentFast,
        }}
      />

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "10px 18px",
          maxWidth: 910,
        }}
      >
        {words.map((word, idx) => {
          const reveal = interpolate(frame - idx * 2, [0, 11], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: ease,
          });
          const isHighlight =
            data.highlightWord &&
            word.toLowerCase().replace(/[^a-z0-9]/g, "") ===
              data.highlightWord.toLowerCase().replace(/[^a-z0-9]/g, "");

          return (
            <span
              key={`${word}-${idx}`}
              style={{
                fontFamily: FONT_HEADLINE,
                fontSize: 74,
                fontWeight: 800,
                lineHeight: 1.14,
                letterSpacing: "-0.03em",
                color: isHighlight ? tokens.accentFast : tokens.text,
                borderBottom: isHighlight ? `4px solid ${tokens.accentFast}` : "none",
                opacity: reveal,
                transform: `translateY(${interpolate(reveal, [0, 1], [18, 0])}px)`,
                display: "inline-block",
              }}
            >
              {word}
            </span>
          );
        })}
      </div>

      {data.cta && (
        <div
          style={{
            opacity: ctaReveal,
            transform: `translateY(${interpolate(ctaReveal, [0, 1], [12, 0])}px)`,
            display: "flex",
            alignItems: "center",
            gap: 16,
            backgroundColor: tokens.surface,
            border: `1.5px solid ${tokens.borderStrong}`,
            borderRadius: 14,
            padding: "18px 30px",
          }}
        >
          <Bookmark size={28} color={tokens.accentPrimary} strokeWidth={2.2} />
          <span
            style={{
              fontFamily: FONT_BODY,
              fontSize: 30,
              fontWeight: 600,
              color: tokens.text,
            }}
          >
            {data.cta}
          </span>
        </div>
      )}

      <div
        style={{
          opacity: ctaReveal,
          fontFamily: FONT_MONO,
          fontSize: 24,
          fontWeight: 600,
          color: tokens.textMuted,
        }}
      >
        {handle}
      </div>
    </AbsoluteFill>
  );
};
