import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import {
  DEFAULT_BRAND_HANDLE,
  FONT_MONO,
  getThemeTokens,
  ThemeMode,
  VisualPreset,
} from "../types";

interface ProgressBarProps {
  handle?: string;
  category?: string;
  preset?: ThemeMode | VisualPreset;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  handle = DEFAULT_BRAND_HANDLE,
  category,
  preset = "editorial-paper",
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const tokens = getThemeTokens(preset);
  const progress = Math.min(1, Math.max(0, frame / Math.max(1, durationInFrames - 1)));

  return (
    <>
      {/* Thin editorial progress line */}
      <div
        style={{
          position: "absolute",
          top: 58,
          left: 64,
          right: 64,
          height: 3,
          borderRadius: 999,
          backgroundColor: tokens.border,
          overflow: "hidden",
          zIndex: 50,
        }}
      >
        <div
          style={{
            width: `${progress * 100}%`,
            height: "100%",
            backgroundColor: tokens.accentPrimary,
          }}
        />
      </div>

      {/* Editorial top metadata bar */}
      <div
        style={{
          position: "absolute",
          top: 80,
          left: 64,
          right: 64,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          zIndex: 50,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Minimalist StackTheory 3-layer isometric "S" brand mark */}
          <svg width={24} height={24} viewBox="0 0 32 32" fill="none">
            <path d="M16 4L28 10L16 16L4 10L16 4Z" fill={tokens.text} />
            <path d="M4 16L16 22L28 16L24 14L16 18L8 14L4 16Z" fill={tokens.accentPrimary} />
            <path d="M4 22L16 28L28 22L24 20L16 24L8 20L4 22Z" fill={tokens.text} opacity={0.85} />
          </svg>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 22,
              fontWeight: 700,
              color: tokens.textMuted,
              letterSpacing: "0.02em",
            }}
          >
            {handle || DEFAULT_BRAND_HANDLE}
          </span>
        </div>

        {category && (
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 20,
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.1em",
              color: tokens.accentFast,
            }}
          >
            {category}
          </span>
        )}
      </div>
    </>
  );
};
