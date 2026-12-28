import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";

interface HandDrawnUnderlineProps {
  color: string;
  startFrame?: number;
  durationFrames?: number;
  width?: number;
}

/**
 * Subtle hand-drawn editorial marker underline that strokes itself in smoothly.
 */
export const HandDrawnUnderline: React.FC<HandDrawnUnderlineProps> = ({
  color,
  startFrame = 8,
  durationFrames = 14,
  width = 220,
}) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame - startFrame, [0, durationFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const pathLength = 260;

  return (
    <svg
      width={width}
      height={16}
      viewBox="0 0 240 16"
      fill="none"
      style={{ display: "block", overflow: "visible", pointerEvents: "none" }}
    >
      <path
        d="M 3 11 C 58 4, 152 3, 237 10"
        stroke={color}
        strokeWidth={4.5}
        strokeLinecap="round"
        strokeDasharray={pathLength}
        strokeDashoffset={pathLength * (1 - progress)}
      />
    </svg>
  );
};

interface HandDrawnCircleProps {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  color: string;
  startFrame?: number;
  durationFrames?: number;
}

/**
 * Hand-drawn editorial SVG annotation ring (Vox / Johnny Harris style)
 * that draws itself around a focal point on an SVG canvas.
 */
export const HandDrawnCircle: React.FC<HandDrawnCircleProps> = ({
  cx,
  cy,
  rx,
  ry,
  color,
  startFrame = 18,
  durationFrames = 16,
}) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame - startFrame, [0, durationFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const circumference = 2 * Math.PI * Math.sqrt((rx * rx + ry * ry) / 2) * 1.15;
  const d = [
    `M ${cx - rx * 0.92} ${cy - ry * 0.15}`,
    `C ${cx - rx * 0.98} ${cy - ry * 1.02}, ${cx + rx * 0.95} ${cy - ry * 1.08}, ${cx + rx * 0.98} ${cy - ry * 0.08}`,
    `C ${cx + rx * 1.02} ${cy + ry * 0.95}, ${cx - rx * 0.92} ${cy + ry * 1.04}, ${cx - rx * 0.96} ${cy + ry * 0.06}`,
  ].join(" ");

  return (
    <path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={3.2}
      strokeLinecap="round"
      strokeDasharray={circumference}
      strokeDashoffset={circumference * (1 - progress)}
      opacity={progress > 0.02 ? 0.95 : 0}
    />
  );
};
