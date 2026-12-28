import React, { useMemo } from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT_BODY, getThemeTokens, ThemeMode, VisualPreset, WordTiming } from "../types";
import { groupCaptionPhrases, normalizeWord } from "../utils/captions";

interface CaptionsProps {
  words: WordTiming[];
  keywords?: string[];
  preset?: ThemeMode | VisualPreset;
}

export const Captions: React.FC<CaptionsProps> = ({
  words,
  keywords = [],
  preset = "editorial-paper",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;
  const tokens = getThemeTokens(preset);

  const keywordSet = useMemo(() => new Set(keywords.map(normalizeWord)), [keywords]);
  const phrases = useMemo(() => groupCaptionPhrases(words), [words]);

  const activePhrase = phrases.find(
    (p) => currentSec >= p.startSec - 0.03 && currentSec <= p.endSec
  );

  if (!activePhrase) return null;

  const phraseStartFrame = Math.floor(activePhrase.startSec * fps);
  const fade = interpolate(frame - phraseStartFrame, [0, 5], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Safe zone: comfortably above Reels/Shorts bottom overlay, avoiding right-side icons
  return (
    <div
      style={{
        position: "absolute",
        bottom: 325,
        left: 68,
        right: 108,
        display: "flex",
        justifyContent: "center",
        zIndex: 60,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          opacity: fade,
          transform: `translateY(${interpolate(fade, [0, 1], [6, 0])}px)`,
          backgroundColor: tokens.captionBg,
          border: `1px solid ${tokens.borderStrong}`,
          borderRadius: 16,
          padding: "16px 28px",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "6px 12px",
          maxWidth: 870,
        }}
      >
        {activePhrase.words.map((w, idx) => {
          const isKeyword = keywordSet.has(normalizeWord(w.text));
          const isSpoken = currentSec >= w.startSec - 0.03;

          return (
            <span
              key={`${w.text}-${idx}`}
              style={{
                fontFamily: FONT_BODY,
                fontSize: 38,
                fontWeight: isKeyword ? 700 : 500,
                lineHeight: 1.24,
                letterSpacing: "-0.015em",
                color: isKeyword
                  ? tokens.accentPrimary
                  : isSpoken
                    ? tokens.captionText
                    : "rgba(242, 240, 234, 0.58)",
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};
