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
  ArchitectureSceneData,
  ArchNode,
  FONT_HEADLINE,
  FONT_MONO,
  getThemeTokens,
  getTonePalette,
  IconName,
  NodeStatus,
  Tone,
  VisualPreset,
  WordTiming,
} from "../types";
import { layoutArchitectureNodes } from "../utils/diagramLayout";
import { findSpeechCueSec } from "../utils/speechSync";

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

const statusToTone = (status: NodeStatus): Tone | "neutral" => {
  if (status === "overloaded") return "danger";
  if (status === "fast" || status === "healthy") return "fast";
  if (status === "accent") return "accent";
  return "neutral";
};

interface ArchitectureFlowSceneProps {
  data: ArchitectureSceneData;
  preset?: VisualPreset;
  sceneWords?: WordTiming[];
}

const CANVAS_W = 940;
const CANVAS_H = 880;
const NODE_H = 144;
const ease = Easing.out(Easing.cubic);

interface Point {
  x: number;
  y: number;
}

function samplePolyline(pts: Point[], t: number): Point {
  if (pts.length === 0) return { x: 0, y: 0 };
  if (pts.length === 1) return pts[0];

  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    segLens.push(len);
    totalLen += len;
  }
  if (totalLen <= 0.001) return pts[0];

  let target = Math.max(0, Math.min(1, t)) * totalLen;
  for (let i = 0; i < segLens.length; i++) {
    if (target <= segLens[i] || i === segLens.length - 1) {
      const localT = segLens[i] > 0 ? target / segLens[i] : 0;
      return {
        x: pts[i].x + (pts[i + 1].x - pts[i].x) * localT,
        y: pts[i].y + (pts[i + 1].y - pts[i].y) * localT,
      };
    }
    target -= segLens[i];
  }
  return pts[pts.length - 1];
}

function buildRoundedOrthoPath(pts: Point[], radius = 14): string {
  if (pts.length < 2) return "";
  if (pts.length === 2) {
    return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;
  }

  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];

    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const len1 = Math.hypot(v1x, v1y);
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len2 = Math.hypot(v2x, v2y);

    const r = Math.min(radius, len1 / 2, len2 / 2);
    if (r < 1) {
      d += ` L ${curr.x} ${curr.y}`;
      continue;
    }

    const p1x = curr.x + (v1x / len1) * r;
    const p1y = curr.y + (v1y / len1) * r;
    const p2x = curr.x + (v2x / len2) * r;
    const p2y = curr.y + (v2y / len2) * r;
    d += ` L ${p1x} ${p1y} Q ${curr.x} ${curr.y} ${p2x} ${p2y}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

export const ArchitectureFlowScene: React.FC<ArchitectureFlowSceneProps> = ({
  data,
  preset = "editorial-paper",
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

  // Auto-layout top-to-bottom so 9:16 diagrams NEVER crowd horizontally or clip edge labels
  const positionedNodes = useMemo(
    () => layoutArchitectureNodes(data.nodes, data.edges, Boolean(data.metric)),
    [data.nodes, data.edges, data.metric]
  );

  // Adaptive node widths per horizontal layer
  const nodeDims = useMemo(() => {
    const dims = new Map<string, { w: number; h: number }>();
    for (const node of positionedNodes) {
      const sameRowCount = positionedNodes.filter((o) => o.layer === node.layer).length;
      const w = sameRowCount >= 3 ? 222 : sameRowCount === 2 ? 264 : 310;
      dims.set(node.id, { w, h: NODE_H });
    }
    return dims;
  }, [positionedNodes]);

  const nodeMap = useMemo(
    () => new Map(positionedNodes.map((n) => [n.id, n])),
    [positionedNodes]
  );

  const hasOverloaded = useMemo(
    () => positionedNodes.some((n) => n.status === "overloaded"),
    [positionedNodes]
  );

  // Speech-synced focus phases (strictly ordered)
  const { phase1Sec, phase2Sec } = useMemo(() => {
    const p1Raw = findSpeechCueSec(sceneWords, [
      "healthy",
      "health",
      "probe",
      "cache",
      "redis",
      "gateway",
      "fast",
      "pool",
      "routes",
      "atomic",
    ]);
    const p1 = p1Raw ?? totalSec * 0.34;
    const p2 =
      findSpeechCueSec(
        sceneWords,
        [
          "isolates",
          "isolate",
          "failing",
          "fail",
          "race",
          "throttling",
          "inaccurate",
          "pulls",
          "rotation",
          "drained",
          "overloaded",
          "miss",
          "slow",
        ],
        p1Raw ?? -Infinity
      ) ?? totalSec * 0.65;

    return {
      phase1Sec: Math.max(0.8, Math.min(p1, totalSec * 0.55)),
      phase2Sec: Math.max(p1 + 0.9, Math.min(p2, totalSec * 0.82)),
    };
  }, [sceneWords, totalSec]);

  const activePhase = currentSec >= phase2Sec ? 2 : currentSec >= phase1Sec ? 1 : 0;

  const isNodeFocused = (node: ArchNode) => {
    if (hasOverloaded) {
      if (activePhase === 0) return node.status === "neutral" || node.status === "accent";
      if (activePhase === 1)
        return node.status === "accent" || node.status === "healthy" || node.status === "fast";
      return node.status === "accent" || node.status === "overloaded";
    }
    // For linear pipelines without overloaded nodes, walk focus top-to-bottom across layers
    const positioned = nodeMap.get(node.id);
    if (!positioned) return true;
    const maxLayer = Math.max(0, ...positionedNodes.map((n) => n.layer));
    if (maxLayer === 0) return true;
    if (activePhase === 0) return positioned.layer === 0;
    if (activePhase === 1) return positioned.layer <= 1;
    return positioned.layer >= maxLayer - 1;
  };

  // Subtle directed camera push-in on the active focal cluster, pulling back near end
  // Strictly monotonic keyframes so Remotion interpolate never throws on early cues
  const camT1 = Math.min(0.6, Math.max(0.2, phase1Sec * 0.5));
  const camT2 = Math.max(camT1 + 0.15, phase1Sec);
  const camT3 = Math.max(camT2 + 0.15, phase2Sec);
  const camT4 = Math.max(camT3 + 0.15, totalSec - 0.6);
  const camT5 = Math.max(camT4 + 0.15, totalSec);

  const cameraScale = interpolate(
    currentSec,
    [0, camT1, camT2, camT3, camT4, camT5],
    [1.0, 1.03, 1.045, 1.05, 1.03, 1.0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const focusedNodes = positionedNodes.filter(isNodeFocused);
  const focusCenterY =
    focusedNodes.length > 0
      ? focusedNodes.reduce((acc, n) => acc + n.y, 0) / focusedNodes.length
      : 45;
  const cameraTranslateY = interpolate(focusCenterY, [15, 72], [18, -18], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Single crisp micro-shake when failure/payoff phase triggers
  const phase2Frame = Math.round(phase2Sec * fps);
  const shakeOffset =
    (hasOverloaded || data.metric?.tone === "danger") &&
    frame >= phase2Frame &&
    frame <= phase2Frame + 8
      ? Math.sin((frame - phase2Frame) * 2.4) * 5 * (1 - (frame - phase2Frame) / 8)
      : 0;

  // Metric footer springs in right on payoff phase
  const metricTriggerFrame = Math.max(14, phase2Frame);
  const metricSpring = spring({
    frame: Math.max(0, frame - metricTriggerFrame),
    fps,
    config: { damping: 16, stiffness: 180 },
  });

  return (
    <AbsoluteFill
      style={{
        padding: "152px 70px 455px 70px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      {/* Editorial Scene Header */}
      <div
        style={{
          width: CANVAS_W,
          opacity: headerReveal,
          transform: `translateY(${interpolate(headerReveal, [0, 1], [12, 0])}px)`,
          marginBottom: 22,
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

      {/* Architectural Diagram Plate */}
      <div
        style={{
          position: "relative",
          width: CANVAS_W,
          height: CANVAS_H,
          borderRadius: 26,
          backgroundColor: tokens.surfaceAlt,
          border: `1.5px solid ${tokens.borderStrong}`,
          boxShadow:
            tokens.mode === "light"
              ? "0 18px 44px rgba(23, 25, 27, 0.07)"
              : "0 24px 56px rgba(0, 0, 0, 0.45)",
          overflow: "hidden",
        }}
      >
        {/* Subtle inner architectural dot matrix */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `radial-gradient(${tokens.gridDot} 1.3px, transparent 1.3px)`,
            backgroundSize: "34px 34px",
            opacity: 0.85,
            pointerEvents: "none",
          }}
        />

        {/* Directed Camera Layer */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform: `scale(${cameraScale}) translateY(${cameraTranslateY}px)`,
            transformOrigin: "50% 44%",
          }}
        >
          {/* SVG Orthogonal Bus Connectors + Arrowheads + Data Packets */}
          <svg
            width={CANVAS_W}
            height={CANVAS_H}
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          >
            <defs>
              {(["danger", "fast", "accent", "neutral"] as const).map((t) => {
                const col = getTonePalette(t, preset).main;
                return (
                  <marker
                    key={t}
                    id={`arrow-${t}`}
                    markerWidth="10"
                    markerHeight="10"
                    refX="8"
                    refY="5"
                    orient="auto"
                  >
                    <path d="M 1 1 L 9 5 L 1 9 z" fill={col} />
                  </marker>
                );
              })}
            </defs>

            {data.edges.map((edge, edgeIdx) => {
              const from = nodeMap.get(edge.from);
              const to = nodeMap.get(edge.to);
              if (!from || !to) return null;

              const fromDim = nodeDims.get(from.id) ?? { w: 260, h: NODE_H };
              const toDim = nodeDims.get(to.id) ?? { w: 260, h: NODE_H };

              const cx1 = (from.x / 100) * CANVAS_W;
              const cy1 = (from.y / 100) * CANVAS_H;
              const cx2 = (to.x / 100) * CANVAS_W;
              const cy2 = (to.y / 100) * CANVAS_H;

              const isDownward = cy2 > cy1 + 40;
              const startX = cx1;
              const startY = isDownward ? cy1 + fromDim.h / 2 + 2 : cy1;
              const endX = cx2;
              const endY = isDownward ? cy2 - toDim.h / 2 - 8 : cy2;

              let pts: Point[];
              if (isDownward && Math.abs(endX - startX) > 12) {
                const busY = startY + (endY - startY) * 0.34;
                pts = [
                  { x: startX, y: startY },
                  { x: startX, y: busY },
                  { x: endX, y: busY },
                  { x: endX, y: endY },
                ];
              } else {
                pts = [
                  { x: startX, y: startY },
                  { x: endX, y: endY },
                ];
              }

              const pathD = buildRoundedOrthoPath(pts, 16);
              const toneKey = edge.tone ?? "neutral";
              const palette = getTonePalette(toneKey, preset);

              const edgeReveal = interpolate(frame - (4 + edgeIdx * 3), [0, 12], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: ease,
              });

              const edgeFocused = isNodeFocused(to);
              const finalOpacity = edgeReveal * (edgeFocused ? 1 : 0.42);

              const packetCount = Math.min(edge.packetCount ?? 2, 3);
              const speedFrames =
                edge.speed === "fast" ? 32 : edge.speed === "slow" ? 76 : 48;

              const isFanOut = isDownward && Math.abs(endX - startX) > 12;
              const labelPos: Point = isFanOut
                ? { x: endX, y: endY - 30 }
                : isDownward
                  ? { x: endX, y: (startY + endY) / 2 }
                  : samplePolyline(pts, 0.5);

              const labelText = edge.label || "";
              const pillW = Math.max(96, labelText.length * 12.4 + 32);

              return (
                <g key={`${edge.from}-${edge.to}-${edgeIdx}`} opacity={finalOpacity}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke={palette.main}
                    strokeWidth={edgeFocused ? 3.2 : 2.2}
                    strokeDasharray={edge.dashed ? "9 7" : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    markerEnd={`url(#arrow-${toneKey})`}
                  />

                  {!edge.dashed &&
                    Array.from({ length: packetCount }).map((_, pIdx) => {
                      const t = (frame / speedFrames + pIdx / packetCount) % 1;
                      const pos = samplePolyline(pts, t);
                      return (
                        <circle
                          key={pIdx}
                          cx={pos.x}
                          cy={pos.y}
                          r={6.5}
                          fill={palette.main}
                          stroke={tokens.surface}
                          strokeWidth={2.5}
                        />
                      );
                    })}

                  {labelText && (
                    <g transform={`translate(${labelPos.x}, ${labelPos.y})`}>
                      <rect
                        x={-pillW / 2}
                        y={-18}
                        width={pillW}
                        height={36}
                        rx={10}
                        fill={tokens.surface}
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
                        fontWeight={700}
                      >
                        {labelText}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {/* System Nodes */}
          {positionedNodes.map((node, idx) => {
            const entrySpring = spring({
              frame: Math.max(0, frame - idx * 3),
              fps,
              config: { damping: 16, stiffness: 170 },
            });

            const dim = nodeDims.get(node.id) ?? { w: 260, h: NODE_H };
            const palette = getTonePalette(statusToTone(node.status), preset);
            const IconComponent = ICONS[node.icon] ?? Server;
            const focused = isNodeFocused(node);
            const isDangerFocus = focused && node.status === "overloaded" && activePhase === 2;
            const nodeShake = isDangerFocus ? shakeOffset : 0;

            return (
              <div
                key={node.id}
                style={{
                  position: "absolute",
                  left: `${node.x}%`,
                  top: `${node.y}%`,
                  transform: `translate(-50%, -50%) translate(${nodeShake}px, ${interpolate(entrySpring, [0, 1], [16, 0])}px) scale(${focused ? 1.03 : 0.98})`,
                  opacity: entrySpring * (focused ? 1 : 0.54),
                  width: dim.w,
                  height: dim.h,
                  padding: "16px 14px",
                  borderRadius: 18,
                  backgroundColor: tokens.surface,
                  border: `${focused ? 2.2 : 1.5}px solid ${focused ? palette.main : tokens.borderStrong}`,
                  boxShadow: focused
                    ? tokens.mode === "light"
                      ? "0 14px 30px rgba(23, 25, 27, 0.11)"
                      : "0 16px 36px rgba(0, 0, 0, 0.52)"
                    : "none",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                  gap: 8,
                  boxSizing: "border-box",
                }}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: palette.softBg,
                    border: isDangerFocus ? `1.5px solid ${palette.main}` : "none",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <IconComponent size={23} color={palette.main} strokeWidth={2.2} />
                </div>

                <div
                  style={{
                    fontFamily: FONT_HEADLINE,
                    fontSize: dim.w < 235 ? 23 : 26,
                    fontWeight: 800,
                    color: tokens.text,
                    lineHeight: 1.12,
                    whiteSpace: "nowrap",
                  }}
                >
                  {node.label}
                </div>

                {node.sublabel && (
                  <div
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: dim.w < 235 ? 16 : 18,
                      fontWeight: 700,
                      color: palette.main,
                      backgroundColor: palette.softBg,
                      padding: "4px 12px",
                      borderRadius: 8,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {node.sublabel}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Crisp Single-Line Editorial Metric Footer (outside camera zoom so it stays anchored) */}
        {data.metric && (
          <div
            style={{
              position: "absolute",
              bottom: 26,
              left: "50%",
              transform: `translateX(calc(-50% + ${!hasOverloaded && data.metric.tone === "danger" ? shakeOffset : 0}px)) translateY(${interpolate(metricSpring, [0, 1], [18, 0])}px) scale(${interpolate(metricSpring, [0, 1], [0.95, 1])})`,
              opacity: metricSpring,
              backgroundColor: tokens.surface,
              border: `1.5px solid ${getTonePalette(data.metric.tone, preset).border}`,
              borderLeft: `5px solid ${getTonePalette(data.metric.tone, preset).main}`,
              borderRadius: 14,
              padding: "14px 28px",
              display: "flex",
              alignItems: "center",
              gap: 18,
              whiteSpace: "nowrap",
              maxWidth: CANVAS_W - 64,
              boxShadow:
                tokens.mode === "light"
                  ? "0 10px 24px rgba(23, 25, 27, 0.08)"
                  : "0 14px 32px rgba(0, 0, 0, 0.45)",
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                backgroundColor: getTonePalette(data.metric.tone, preset).main,
                flexShrink: 0,
              }}
            />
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
              {data.metric.label}
            </span>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 28,
                fontWeight: 800,
                color: getTonePalette(data.metric.tone, preset).main,
              }}
            >
              {data.metric.value}
            </span>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
