import React, { useMemo } from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  CodeSceneData,
  FONT_HEADLINE,
  FONT_MONO,
  getThemeTokens,
  VisualPreset,
  WordTiming,
} from "../types";
import { findSpeechCueSec } from "../utils/speechSync";
import { SYNTAX_COLORS, tokenizeCodeLine } from "../utils/syntaxHighlight";

interface CodeSpotlightSceneProps {
  data: CodeSceneData;
  preset?: VisualPreset;
  sceneWords?: WordTiming[];
}

export const CodeSpotlightScene: React.FC<CodeSpotlightSceneProps> = ({
  data,
  preset = "editorial-paper",
  sceneWords = [],
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const currentSec = frame / fps;
  const totalSec = durationInFrames / fps;
  const tokens = getThemeTokens(preset);

  const windowSpring = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 160 },
  });

  // Progressive speech-synced highlight across highlightLines
  const lineRevealSecs = useMemo(() => {
    const sorted = [...data.highlightLines].sort((a, b) => a - b);
    return sorted.map((lineNum, idx) => {
      const lineText = data.lines[lineNum - 1] || "";
      const keyTokens = lineText
        .replace(/[^a-zA-Z0-9_]+/g, " ")
        .trim()
        .split(/\s+/)
        .filter((t) => t.length >= 4);
      const cue = findSpeechCueSec(sceneWords, keyTokens);
      if (cue !== null) return cue;
      return idx === 0 ? 0.35 : (idx / Math.max(1, sorted.length)) * totalSec * 0.65;
    });
  }, [data.highlightLines, data.lines, sceneWords, totalSec]);

  const activeHighlightLines = useMemo(() => {
    const sorted = [...data.highlightLines].sort((a, b) => a - b);
    const active = new Set<number>();
    sorted.forEach((lineNum, idx) => {
      if (currentSec >= lineRevealSecs[idx] - 0.15) active.add(lineNum);
    });
    if (active.size === 0 && sorted.length > 0) active.add(sorted[0]);
    return active;
  }, [data.highlightLines, lineRevealSecs, currentSec]);

  return (
    <AbsoluteFill
      style={{
        padding: "172px 72px 455px 72px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "flex-start",
        gap: 26,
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

      {/* Editorial Graphite Code Plate */}
      <div
        style={{
          width: "100%",
          opacity: windowSpring,
          transform: `translateY(${interpolate(windowSpring, [0, 1], [18, 0])}px)`,
          borderRadius: 20,
          backgroundColor: tokens.codeBg,
          border: `1.5px solid ${tokens.borderStrong}`,
          boxShadow:
            tokens.mode === "light"
              ? "0 20px 50px rgba(23, 25, 27, 0.16)"
              : "0 24px 55px rgba(0, 0, 0, 0.5)",
          overflow: "hidden",
        }}
      >
        {/* Minimal header bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "18px 26px",
            backgroundColor: "rgba(255, 255, 255, 0.04)",
            borderBottom: "1px solid rgba(242, 240, 234, 0.1)",
          }}
        >
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 22,
              fontWeight: 600,
              color: tokens.codeMuted,
            }}
          >
            {data.filename}
          </span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 18,
              fontWeight: 700,
              color: tokens.accentFast,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            Production Config
          </span>
        </div>

        {/* Code lines */}
        <div style={{ padding: "24px 0" }}>
          {data.lines.map((line, i) => {
            const lineNum = i + 1;
            const isHighlighted =
              data.highlightLines.length === 0 || activeHighlightLines.has(lineNum);
            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "11px 28px",
                  backgroundColor:
                    data.highlightLines.length > 0 && isHighlighted
                      ? "rgba(198, 106, 67, 0.16)"
                      : "transparent",
                  borderLeft:
                    data.highlightLines.length > 0 && isHighlighted
                      ? `4px solid ${tokens.accentPrimary}`
                      : "4px solid transparent",
                  opacity: isHighlighted ? 1 : 0.34,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 22,
                    color: tokens.codeMuted,
                    width: 42,
                    flexShrink: 0,
                  }}
                >
                  {lineNum}
                </span>
                <pre
                  style={{
                    margin: 0,
                    fontFamily: FONT_MONO,
                    fontSize: 26,
                    fontWeight: isHighlighted ? 700 : 500,
                    color: tokens.codeText,
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                  }}
                >
                  {tokenizeCodeLine(line).map((tok, tIdx) => (
                    <span
                      key={tIdx}
                      style={{
                        color: SYNTAX_COLORS[tok.kind],
                        fontStyle: tok.kind === "comment" ? "italic" : "normal",
                      }}
                    >
                      {tok.text}
                    </span>
                  ))}
                </pre>
              </div>
            );
          })}
        </div>
      </div>

      {data.captionNote && (
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 23,
            fontWeight: 600,
            color: tokens.accentFast,
            backgroundColor: tokens.surface,
            border: `1.5px solid ${tokens.borderStrong}`,
            borderLeft: `5px solid ${tokens.accentFast}`,
            padding: "14px 26px",
            borderRadius: 12,
          }}
        >
          {data.captionNote}
        </div>
      )}
    </AbsoluteFill>
  );
};
