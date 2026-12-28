import React from "react";
import { AbsoluteFill } from "remotion";
import { getThemeTokens, ThemeMode, VisualPreset } from "../types";

interface BackgroundProps {
  preset?: ThemeMode | VisualPreset;
}

export const Background: React.FC<BackgroundProps> = ({ preset = "editorial-paper" }) => {
  const tokens = getThemeTokens(preset);

  const renderPattern = () => {
    switch (tokens.bgPattern) {
      case "blueprint":
        return (
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage: `linear-gradient(${tokens.gridDot} 1px, transparent 1px), linear-gradient(90deg, ${tokens.gridDot} 1px, transparent 1px)`,
              backgroundSize: "52px 52px",
              opacity: 0.7,
              maskImage:
                "radial-gradient(ellipse 92% 82% at 50% 45%, black 42%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 92% 82% at 50% 45%, black 42%, transparent 100%)",
            }}
          />
        );
      case "hatch":
        return (
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage: `repeating-linear-gradient(-45deg, ${tokens.gridDot}, ${tokens.gridDot} 1px, transparent 1px, transparent 28px)`,
              opacity: 0.55,
              maskImage:
                "radial-gradient(ellipse 88% 78% at 50% 46%, black 38%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 88% 78% at 50% 46%, black 38%, transparent 100%)",
            }}
          />
        );
      case "ruled":
        return (
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage: `linear-gradient(to bottom, ${tokens.gridDot} 1px, transparent 1px)`,
              backgroundSize: "100% 48px",
              opacity: 0.75,
              maskImage:
                "radial-gradient(ellipse 94% 84% at 50% 48%, black 45%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 94% 84% at 50% 48%, black 45%, transparent 100%)",
            }}
          />
        );
      case "terminal":
        return (
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage: `radial-gradient(${tokens.gridDot} 1.2px, transparent 1.2px), linear-gradient(${tokens.border} 1px, transparent 1px)`,
              backgroundSize: "32px 32px, 100% 96px",
              opacity: 0.7,
              maskImage:
                "radial-gradient(ellipse 90% 80% at 50% 46%, black 45%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 90% 80% at 50% 46%, black 45%, transparent 100%)",
            }}
          />
        );
      case "dots":
      default:
        return (
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage: `radial-gradient(${tokens.gridDot} 1.4px, transparent 1.4px)`,
              backgroundSize: "40px 40px",
              maskImage:
                "radial-gradient(ellipse 90% 80% at 50% 46%, black 45%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 90% 80% at 50% 46%, black 45%, transparent 100%)",
            }}
          />
        );
    }
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: tokens.bg,
        overflow: "hidden",
      }}
    >
      {renderPattern()}

      {/* Editorial framing hairline */}
      <div
        style={{
          position: "absolute",
          inset: 34,
          border: `1px solid ${tokens.border}`,
          borderRadius: 24,
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
