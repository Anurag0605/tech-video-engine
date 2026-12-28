import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { HandDrawnCircle } from "../components/HandDrawnAccent";
import {
  AnnotatedChartSceneData,
  FONT_HEADLINE,
  FONT_MONO,
  getThemeTokens,
  getTonePalette,
  VisualPreset,
} from "../types";

interface AnnotatedChartSceneProps {
  data: AnnotatedChartSceneData;
  preset: VisualPreset;
}

const CHART_W = 860;
const CHART_H = 500;
const PAD_L = 74;
const PAD_R = 40;
const PAD_T = 56;
const PAD_B = 64;
const ease = Easing.out(Easing.cubic);

function buildSmoothPath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const mx = (p0.x + p1.x) / 2;
    d += ` C ${mx} ${p0.y}, ${mx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export const AnnotatedChartScene: React.FC<AnnotatedChartSceneProps> = ({
  data,
  preset,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tokens = getThemeTokens(preset);

  const headerReveal = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  const drawProgress = interpolate(frame, [8, 42], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  const badgeSpring = spring({
    frame: Math.max(0, frame - 36),
    fps,
    config: { damping: 16, stiffness: 175 },
  });

  const plotW = CHART_W - PAD_L - PAD_R;
  const plotH = CHART_H - PAD_T - PAD_B;

  return (
    <AbsoluteFill
      style={{
        padding: "152px 70px 455px 70px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      {/* Header */}
      <div
        style={{
          width: 940,
          opacity: headerReveal,
          transform: `translateY(${interpolate(headerReveal, [0, 1], [12, 0])}px)`,
          marginBottom: 22,
        }}
      >
        {data.kicker && (
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: tokens.accentPrimary,
              marginBottom: 6,
            }}
          >
            {data.kicker}
          </div>
        )}
        <h2
          style={{
            margin: 0,
            fontFamily: FONT_HEADLINE,
            fontSize: 50,
            fontWeight: 800,
            color: tokens.text,
            letterSpacing: "-0.03em",
          }}
        >
          {data.title}
        </h2>
      </div>

      {/* Vox-Style Editorial Chart Plate */}
      <div
        style={{
          width: 940,
          borderRadius: 26,
          backgroundColor: tokens.surface,
          border: `1.5px solid ${tokens.borderStrong}`,
          boxShadow:
            tokens.mode === "light"
              ? "0 18px 44px rgba(23, 25, 27, 0.07)"
              : "0 24px 56px rgba(0, 0, 0, 0.45)",
          padding: "30px 40px 28px 40px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 18,
          boxSizing: "border-box",
        }}
      >
        {/* Top Legend */}
        <div
          style={{
            width: "100%",
            display: "flex",
            justifyContent: "flex-start",
            gap: 28,
            flexWrap: "wrap",
          }}
        >
          {data.series.map((s, idx) => {
            const palette = getTonePalette(s.tone, preset);
            return (
              <div
                key={`${s.label}-${idx}`}
                style={{ display: "flex", alignItems: "center", gap: 10 }}
              >
                <span
                  style={{
                    width: 24,
                    height: 5,
                    borderRadius: 999,
                    backgroundColor: palette.main,
                  }}
                />
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 21,
                    fontWeight: 700,
                    color: tokens.text,
                  }}
                >
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Animated SVG Evidence Chart */}
        <svg width={CHART_W} height={CHART_H} style={{ overflow: "visible" }}>
          <defs>
            <clipPath id="chart-reveal-clip">
              <rect
                x={PAD_L - 8}
                y={0}
                width={(plotW + 24) * drawProgress}
                height={CHART_H}
              />
            </clipPath>
          </defs>

          {/* Horizontal reference gridlines */}
          {[0, 25, 50, 75, 100].map((val) => {
            const y = PAD_T + plotH - (val / 100) * plotH;
            return (
              <g key={val}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={PAD_L + plotW}
                  y2={y}
                  stroke={tokens.borderStrong}
                  strokeWidth={1}
                  strokeDasharray={val === 0 ? undefined : "5 6"}
                />
                <text
                  x={PAD_L - 14}
                  y={y + 6}
                  textAnchor="end"
                  fill={tokens.textMuted}
                  fontFamily={FONT_MONO}
                  fontSize={17}
                  fontWeight={600}
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Axis Labels */}
          <text
            x={16}
            y={PAD_T + plotH / 2}
            textAnchor="middle"
            fill={tokens.textMuted}
            fontFamily={FONT_MONO}
            fontSize={18}
            fontWeight={700}
            transform={`rotate(-90 16 ${PAD_T + plotH / 2})`}
          >
            {data.yAxisLabel}
          </text>
          <text
            x={PAD_L + plotW / 2}
            y={CHART_H - 12}
            textAnchor="middle"
            fill={tokens.textMuted}
            fontFamily={FONT_MONO}
            fontSize={18}
            fontWeight={700}
          >
            {data.xAxisLabel}
          </text>

          {/* Series Curves */}
          {data.series.map((s, sIdx) => {
            const palette = getTonePalette(s.tone, preset);
            const pts = s.points.map((val, i) => ({
              x: PAD_L + (plotW * i) / Math.max(1, s.points.length - 1),
              y: PAD_T + plotH - (Math.min(100, Math.max(0, val)) / 100) * plotH,
            }));
            const pathD = buildSmoothPath(pts);

            const annoIdx =
              typeof s.annotationIndex === "number"
                ? Math.min(pts.length - 1, Math.max(0, s.annotationIndex))
                : pts.reduce((best, p, i, arr) => (p.y < arr[best].y ? i : best), 0);
            const annoPt = pts[annoIdx];
            const annoReveal = interpolate(frame - (28 + sIdx * 10), [0, 12], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: ease,
            });

            return (
              <g key={`${s.label}-${sIdx}`}>
                <path
                  d={pathD}
                  fill="none"
                  stroke={palette.main}
                  strokeWidth={4.5}
                  strokeLinecap="round"
                  clipPath="url(#chart-reveal-clip)"
                />

                {annoPt && s.annotation && (
                  <g opacity={annoReveal}>
                    <HandDrawnCircle
                      cx={annoPt.x}
                      cy={annoPt.y}
                      rx={22}
                      ry={22}
                      color={palette.main}
                      startFrame={26 + sIdx * 10}
                      durationFrames={14}
                    />
                    <circle
                      cx={annoPt.x}
                      cy={annoPt.y}
                      r={7}
                      fill={palette.main}
                      stroke={tokens.surface}
                      strokeWidth={3}
                    />
                    <g
                      transform={`translate(${Math.min(PAD_L + plotW - 110, Math.max(PAD_L + 110, annoPt.x))}, ${Math.max(26, annoPt.y - 42)})`}
                    >
                      <rect
                        x={-(s.annotation.length * 6.5 + 18)}
                        y={-18}
                        width={s.annotation.length * 13 + 36}
                        height={36}
                        rx={10}
                        fill={tokens.surfaceAlt}
                        stroke={palette.border}
                        strokeWidth={1.5}
                      />
                      <text
                        x={0}
                        y={6}
                        textAnchor="middle"
                        fill={palette.main}
                        fontFamily={FONT_MONO}
                        fontSize={18}
                        fontWeight={800}
                      >
                        {s.annotation}
                      </text>
                    </g>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* Bottom Takeaway Badge */}
        {data.takeawayBadge && (
          <div
            style={{
              opacity: badgeSpring,
              transform: `translateY(${interpolate(badgeSpring, [0, 1], [14, 0])}px)`,
              backgroundColor: tokens.surfaceAlt,
              border: `1.5px solid ${getTonePalette(data.takeawayBadge.tone, preset).border}`,
              borderLeft: `5px solid ${getTonePalette(data.takeawayBadge.tone, preset).main}`,
              borderRadius: 14,
              padding: "14px 28px",
              display: "flex",
              alignItems: "center",
              gap: 16,
              whiteSpace: "nowrap",
            }}
          >
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 20,
                fontWeight: 600,
                color: tokens.textMuted,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
              }}
            >
              {data.takeawayBadge.label}
            </span>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 26,
                fontWeight: 800,
                color: getTonePalette(data.takeawayBadge.tone, preset).main,
              }}
            >
              {data.takeawayBadge.value}
            </span>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
